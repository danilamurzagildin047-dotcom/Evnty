import uuid
from datetime import datetime
from time import time
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from jose import jwt

from app.config import settings

ALGORITHM = settings.jwt_algorithm
SECRET = settings.jwt_secret_key

_USER_ID = str(uuid.uuid4())


def _make_token():
    return jwt.encode(
        {"user_id": _USER_ID, "email": "test@test.com", "type": "access", "exp": int(time()) + 3600},
        SECRET,
        algorithm=ALGORITHM,
    )


AUTH_HEADERS = {"Authorization": f"Bearer {_make_token()}"}

_PAGE_ID = uuid.uuid4()
_SECTION_ID = uuid.uuid4()


def _make_page(
    tenant_id=None,
    is_published=False,
    sections=None,
):
    page = MagicMock()
    page.id = _PAGE_ID
    page.tenant_id = tenant_id or uuid.UUID(_USER_ID)
    page.meta_title = "Test Page"
    page.meta_description = "Test description"
    page.theme = "default"
    page.primary_color = "#3498db"
    page.font_family = "Inter"
    page.is_published = is_published
    page.custom_css = None
    page.created_at = datetime.utcnow()
    page.updated_at = None
    page.sections = sections or []
    return page


def _make_section(section_type="hero", order=0, data=None):
    section = MagicMock()
    section.id = _SECTION_ID
    section.page_id = _PAGE_ID
    section.type = section_type
    section.order = order
    section.enabled = True
    section.data = data or {"title": "Hello"}
    section.created_at = datetime.utcnow()
    return section


class TestGetMyPage:
    @pytest.mark.asyncio
    async def test_get_my_page_creates_if_not_exists(self, client, mock_db):
        """GET /my — создаёт страницу если нет"""
        page = _make_page()

        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = None
        mock_db.execute.return_value = result_mock

        # После create, refresh вернёт page
        mock_db.refresh.side_effect = lambda obj, **kwargs: _apply_page_attrs(obj, page)

        resp = await client.get("/my", headers=AUTH_HEADERS)
        assert resp.status_code == 200
        data = resp.json()
        assert data["theme"] == "default"
        assert data["primary_color"] == "#3498db"

    @pytest.mark.asyncio
    async def test_get_my_page_returns_existing(self, client, mock_db):
        """GET /my — возвращает существующую"""
        page = _make_page()

        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = page
        mock_db.execute.return_value = result_mock

        resp = await client.get("/my", headers=AUTH_HEADERS)
        assert resp.status_code == 200
        assert resp.json()["tenant_id"] == _USER_ID


class TestAddSection:
    @pytest.mark.asyncio
    async def test_add_section_success(self, client, mock_db):
        """POST /my/sections — добавляет секцию"""
        page = _make_page()
        section = _make_section()

        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = page
        mock_db.execute.return_value = result_mock
        mock_db.refresh.side_effect = lambda obj, **kwargs: _apply_section_attrs(obj, section)

        resp = await client.post(
            "/my/sections",
            json={"type": "hero", "order": 0, "data": {"title": "Hello"}},
            headers=AUTH_HEADERS,
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["type"] == "hero"

    @pytest.mark.asyncio
    async def test_add_section_invalid_type(self, client, mock_db):
        """POST /my/sections — невалидный тип → 422"""
        resp = await client.post(
            "/my/sections",
            json={"type": "invalid_type", "order": 0},
            headers=AUTH_HEADERS,
        )
        assert resp.status_code == 422


class TestDeleteSection:
    @pytest.mark.asyncio
    async def test_delete_section_success(self, client, mock_db):
        """DELETE /my/sections/{id} — удаляет секцию"""
        page = _make_page()
        section = _make_section()
        section.page_id = page.id

        calls = [0]
        result_mock_page = MagicMock()
        result_mock_page.scalar_one_or_none.return_value = page
        result_mock_section = MagicMock()
        result_mock_section.scalar_one_or_none.return_value = section

        async def side_effect(*args, **kwargs):
            calls[0] += 1
            if calls[0] == 1:
                return result_mock_page
            return result_mock_section

        mock_db.execute = AsyncMock(side_effect=side_effect)

        resp = await client.delete(
            f"/my/sections/{_SECTION_ID}",
            headers=AUTH_HEADERS,
        )
        assert resp.status_code == 204

    @pytest.mark.asyncio
    async def test_delete_section_not_found(self, client, mock_db):
        """DELETE /my/sections/{id} — не найдена → 404"""
        page = _make_page()

        calls = [0]
        result_mock_page = MagicMock()
        result_mock_page.scalar_one_or_none.return_value = page
        result_mock_empty = MagicMock()
        result_mock_empty.scalar_one_or_none.return_value = None

        async def side_effect(*args, **kwargs):
            calls[0] += 1
            if calls[0] == 1:
                return result_mock_page
            return result_mock_empty

        mock_db.execute = AsyncMock(side_effect=side_effect)

        resp = await client.delete(
            f"/my/sections/{uuid.uuid4()}",
            headers=AUTH_HEADERS,
        )
        assert resp.status_code == 404


class TestPublish:
    @pytest.mark.asyncio
    async def test_publish_page(self, client, mock_db):
        """POST /my/publish — публикация"""
        page = _make_page(is_published=False)

        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = page
        mock_db.execute.return_value = result_mock

        def refresh_published(obj, **kwargs):
            obj.is_published = True
            obj.sections = []
            obj.id = page.id
            obj.tenant_id = page.tenant_id
            obj.meta_title = page.meta_title
            obj.meta_description = page.meta_description
            obj.theme = page.theme
            obj.primary_color = page.primary_color
            obj.font_family = page.font_family
            obj.custom_css = page.custom_css
            obj.created_at = page.created_at
            obj.updated_at = page.updated_at

        mock_db.refresh.side_effect = refresh_published

        resp = await client.post(
            "/my/publish",
            json={"is_published": True},
            headers=AUTH_HEADERS,
        )
        assert resp.status_code == 200
        assert resp.json()["is_published"] is True

    @pytest.mark.asyncio
    async def test_unpublish_page(self, client, mock_db):
        """POST /my/publish — снятие с публикации"""
        page = _make_page(is_published=True)

        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = page
        mock_db.execute.return_value = result_mock

        def refresh_unpublished(obj, **kwargs):
            obj.is_published = False
            obj.sections = []
            obj.id = page.id
            obj.tenant_id = page.tenant_id
            obj.meta_title = page.meta_title
            obj.meta_description = page.meta_description
            obj.theme = page.theme
            obj.primary_color = page.primary_color
            obj.font_family = page.font_family
            obj.custom_css = page.custom_css
            obj.created_at = page.created_at
            obj.updated_at = page.updated_at

        mock_db.refresh.side_effect = refresh_unpublished

        resp = await client.post(
            "/my/publish",
            json={"is_published": False},
            headers=AUTH_HEADERS,
        )
        assert resp.status_code == 200
        assert resp.json()["is_published"] is False


class TestGetBySubdomain:
    @pytest.mark.asyncio
    @patch("app.services.page_service.httpx.AsyncClient")
    async def test_get_by_subdomain_success(self, mock_httpx_class, client, mock_db):
        """GET /by-subdomain/{subdomain} — успех"""
        tenant_id = uuid.UUID(_USER_ID)
        page = _make_page(tenant_id=tenant_id, is_published=True)

        # Mock httpx inter-service call
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"id": str(tenant_id)}

        mock_httpx_instance = AsyncMock()
        mock_httpx_instance.get.return_value = mock_response
        mock_httpx_instance.__aenter__ = AsyncMock(return_value=mock_httpx_instance)
        mock_httpx_instance.__aexit__ = AsyncMock(return_value=False)
        mock_httpx_class.return_value = mock_httpx_instance

        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = page
        mock_db.execute.return_value = result_mock

        resp = await client.get("/by-subdomain/test-org")
        assert resp.status_code == 200
        data = resp.json()
        assert data["tenant_id"] == str(tenant_id)

    @pytest.mark.asyncio
    @patch("app.services.page_service.httpx.AsyncClient")
    async def test_get_by_subdomain_not_found(self, mock_httpx_class, client, mock_db):
        """GET /by-subdomain/{subdomain} — не найдено → 404"""
        mock_response = MagicMock()
        mock_response.status_code = 404

        mock_httpx_instance = AsyncMock()
        mock_httpx_instance.get.return_value = mock_response
        mock_httpx_instance.__aenter__ = AsyncMock(return_value=mock_httpx_instance)
        mock_httpx_instance.__aexit__ = AsyncMock(return_value=False)
        mock_httpx_class.return_value = mock_httpx_instance

        resp = await client.get("/by-subdomain/nonexistent")
        assert resp.status_code == 404


class TestTemplates:
    @pytest.mark.asyncio
    async def test_get_templates(self, client):
        """GET /templates — список шаблонов"""
        resp = await client.get("/templates")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data) == 3
        assert data[0]["name"] == "Базовый"
        assert data[1]["name"] == "Современный"
        assert data[2]["name"] == "Минимал"


def _apply_page_attrs(obj, page):
    obj.id = page.id
    obj.tenant_id = page.tenant_id
    obj.meta_title = page.meta_title
    obj.meta_description = page.meta_description
    obj.theme = page.theme
    obj.primary_color = page.primary_color
    obj.font_family = page.font_family
    obj.is_published = page.is_published
    obj.custom_css = page.custom_css
    obj.created_at = page.created_at
    obj.updated_at = page.updated_at
    obj.sections = page.sections


def _apply_section_attrs(obj, section):
    obj.id = section.id
    obj.page_id = section.page_id
    obj.type = section.type
    obj.order = section.order
    obj.enabled = section.enabled
    obj.data = section.data
    obj.created_at = section.created_at
