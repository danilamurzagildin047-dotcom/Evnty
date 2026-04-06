import uuid
from datetime import datetime
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from passlib.context import CryptContext

from app.main import app
from app.dependencies import get_db, get_redis

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def _make_user(
    email="test@example.com",
    first_name="John",
    last_name="Doe",
    is_active=True,
    is_verified=False,
    password="testpass123",
):
    user = MagicMock()
    user.id = uuid.uuid4()
    user.email = email
    user.first_name = first_name
    user.last_name = last_name
    user.is_active = is_active
    user.is_verified = is_verified
    user.password_hash = pwd_context.hash(password)
    user.created_at = datetime.utcnow()
    user.updated_at = datetime.utcnow()
    return user


class TestRegister:
    @pytest.mark.asyncio
    async def test_register_success(self, client, mock_db):
        """POST /register — успех"""
        user = _make_user(email="new@example.com")

        # First call (get_by_email) returns None, second call is flush/commit
        mock_result_none = MagicMock()
        mock_result_none.scalar_one_or_none.return_value = None
        mock_db.execute.return_value = mock_result_none

        # Patch the repo create to return our mock user
        with patch(
            "app.services.auth_service.UserRepository.create",
            new_callable=AsyncMock,
            return_value=user,
        ), patch(
            "app.services.auth_service.UserRepository.get_by_email",
            new_callable=AsyncMock,
            return_value=None,
        ):
            resp = await client.post(
                "/register",
                json={
                    "email": "new@example.com",
                    "password": "longpassword",
                    "first_name": "Jane",
                    "last_name": "Smith",
                },
            )

        assert resp.status_code == 201
        data = resp.json()
        assert "id" in data

    @pytest.mark.asyncio
    async def test_register_duplicate_email(self, client, mock_db):
        """POST /register — дубликат email → 409"""
        existing_user = _make_user()

        with patch(
            "app.services.auth_service.UserRepository.get_by_email",
            new_callable=AsyncMock,
            return_value=existing_user,
        ):
            resp = await client.post(
                "/register",
                json={
                    "email": "test@example.com",
                    "password": "longpassword",
                    "first_name": "John",
                    "last_name": "Doe",
                },
            )

        assert resp.status_code == 409
        assert "already exists" in resp.json()["detail"]


class TestLogin:
    @pytest.mark.asyncio
    async def test_login_success(self, client, mock_db, mock_redis):
        """POST /login — успех → TokenPair"""
        password = "testpass123"
        user = _make_user(password=password)

        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = user
        mock_db.execute.return_value = mock_result

        resp = await client.post(
            "/login",
            json={"email": "test@example.com", "password": password},
        )

        assert resp.status_code == 200
        data = resp.json()
        assert "access_token" in data
        assert "refresh_token" in data
        assert data["token_type"] == "bearer"

    @pytest.mark.asyncio
    async def test_login_wrong_password(self, client, mock_db):
        """POST /login — неверный пароль → 401"""
        user = _make_user(password="correctpass")

        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = user
        mock_db.execute.return_value = mock_result

        resp = await client.post(
            "/login",
            json={"email": "test@example.com", "password": "wrongpass"},
        )

        assert resp.status_code == 401

    @pytest.mark.asyncio
    async def test_login_nonexistent_email(self, client, mock_db):
        """POST /login — несуществующий email → 401"""
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = None
        mock_db.execute.return_value = mock_result

        resp = await client.post(
            "/login",
            json={"email": "nobody@example.com", "password": "anypass12"},
        )

        assert resp.status_code == 401


class TestRefresh:
    @pytest.mark.asyncio
    async def test_refresh_success(self, client, mock_db, mock_redis):
        """POST /refresh — успех → новый TokenPair"""
        password = "testpass123"
        user = _make_user(password=password)

        # First login to get tokens
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = user
        mock_db.execute.return_value = mock_result

        login_resp = await client.post(
            "/login",
            json={"email": "test@example.com", "password": password},
        )
        refresh_token = login_resp.json()["refresh_token"]

        # Refresh — DB will be called again to look up user
        resp = await client.post(
            "/refresh",
            headers={"Authorization": f"Bearer {refresh_token}"},
        )

        assert resp.status_code == 200
        data = resp.json()
        assert "access_token" in data
        assert "refresh_token" in data

    @pytest.mark.asyncio
    async def test_refresh_expired_token(self, client, mock_db, mock_redis):
        """POST /refresh — истёкший/невалидный токен → 401"""
        resp = await client.post(
            "/refresh",
            headers={"Authorization": "Bearer invalid.token.value"},
        )

        assert resp.status_code == 401


class TestMe:
    @pytest.mark.asyncio
    async def test_me_authorized(self, client, mock_db, mock_redis):
        """GET /me — авторизован → User"""
        password = "testpass123"
        user = _make_user(password=password)

        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = user
        mock_db.execute.return_value = mock_result

        # Login first
        login_resp = await client.post(
            "/login",
            json={"email": "test@example.com", "password": password},
        )
        access_token = login_resp.json()["access_token"]

        resp = await client.get(
            "/me",
            headers={"Authorization": f"Bearer {access_token}"},
        )

        assert resp.status_code == 200
        data = resp.json()
        assert data["email"] == user.email

    @pytest.mark.asyncio
    async def test_me_unauthorized(self, client):
        """GET /me — не авторизован → 401/403"""
        resp = await client.get("/me")
        assert resp.status_code in (401, 403)


class TestAPIKey:
    @pytest.mark.asyncio
    async def test_api_key_create(self, client, mock_db, mock_redis):
        """POST /api-keys — создание API Key"""
        password = "testpass123"
        user = _make_user(password=password)
        tenant_id = uuid.uuid4()

        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = user
        mock_db.execute.return_value = mock_result

        # Login first
        login_resp = await client.post(
            "/login",
            json={"email": "test@example.com", "password": password},
        )
        access_token = login_resp.json()["access_token"]

        # Create with mocked API Key
        api_key_mock = MagicMock()
        api_key_mock.id = uuid.uuid4()
        api_key_mock.name = "Test Key"
        api_key_mock.key_hash = "somehash"
        api_key_mock.allowed_domains = ["https://example.com"]
        api_key_mock.is_active = True
        api_key_mock.created_at = datetime.utcnow()
        api_key_mock.user_id = user.id
        api_key_mock.tenant_id = tenant_id

        with patch("app.repositories.api_key_repository.APIKey", return_value=api_key_mock):
            resp = await client.post(
                f"/api-keys?tenant_id={tenant_id}",
                json={
                    "name": "Test Key",
                    "allowed_domains": ["https://example.com"],
                },
                headers={"Authorization": f"Bearer {access_token}"},
            )

        assert resp.status_code == 201
        data = resp.json()
        assert data["name"] == "Test Key"
        assert "key" in data  # raw key only returned on create

    @pytest.mark.asyncio
    async def test_api_key_validate_valid(self, client, mock_db):
        """POST /api-keys/validate — валидный ключ → true"""
        api_key_mock = MagicMock()
        api_key_mock.allowed_domains = ["https://example.com"]
        api_key_mock.is_active = True

        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = api_key_mock
        mock_db.execute.return_value = mock_result

        resp = await client.post(
            "/api-keys/validate",
            params={"key": "evnt_testkey", "origin": "https://example.com"},
        )

        assert resp.status_code == 200
        assert resp.json()["valid"] is True

    @pytest.mark.asyncio
    async def test_api_key_validate_invalid_origin(self, client, mock_db):
        """POST /api-keys/validate — невалидный origin → false"""
        api_key_mock = MagicMock()
        api_key_mock.allowed_domains = ["https://example.com"]
        api_key_mock.is_active = True

        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = api_key_mock
        mock_db.execute.return_value = mock_result

        resp = await client.post(
            "/api-keys/validate",
            params={"key": "evnt_testkey", "origin": "https://evil.com"},
        )

        assert resp.status_code == 200
        assert resp.json()["valid"] is False

    @pytest.mark.asyncio
    async def test_api_key_revoke(self, client, mock_db, mock_redis):
        """DELETE /api-keys/{id} — отозванный ключ"""
        password = "testpass123"
        user = _make_user(password=password)
        key_id = uuid.uuid4()

        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = user
        mock_db.execute.return_value = mock_result

        # Login
        login_resp = await client.post(
            "/login",
            json={"email": "test@example.com", "password": password},
        )
        access_token = login_resp.json()["access_token"]

        # Mock session.get to return the API key
        api_key_mock = MagicMock()
        api_key_mock.id = key_id
        api_key_mock.user_id = user.id
        mock_db.get.return_value = api_key_mock

        resp = await client.delete(
            f"/api-keys/{key_id}",
            headers={"Authorization": f"Bearer {access_token}"},
        )

        assert resp.status_code == 204
