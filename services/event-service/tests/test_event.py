import uuid
from time import time
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from jose import jwt

from app.config import settings

ALGORITHM = settings.jwt_algorithm
SECRET = settings.jwt_secret_key

USER_ID = str(uuid.uuid4())
TENANT_ID = USER_ID  # В тестах user_id == tenant_id


def _make_token(user_id: str = USER_ID) -> str:
    return jwt.encode(
        {"user_id": user_id, "email": "test@example.com", "type": "access", "exp": int(time()) + 3600},
        SECRET,
        algorithm=ALGORITHM,
    )


AUTH_HEADER = {"Authorization": f"Bearer {_make_token()}"}


def _make_event_mock(
    event_id: uuid.UUID | None = None,
    tenant_id: str = TENANT_ID,
    **overrides,
):
    ev = MagicMock()
    ev.id = event_id or uuid.uuid4()
    ev.tenant_id = uuid.UUID(tenant_id)
    ev.title = overrides.get("title", "Тестовое событие")
    ev.description = overrides.get("description", "Описание")
    ev.category_id = overrides.get("category_id", None)
    ev.address = overrides.get("address", "ул. Тестовая 1")
    ev.city = overrides.get("city", "Москва")
    ev.latitude = overrides.get("latitude", 55.75)
    ev.longitude = overrides.get("longitude", 37.62)
    ev.location = None
    ev.start_date = overrides.get("start_date", "2026-06-01T20:00:00")
    ev.end_date = None
    ev.price_min = overrides.get("price_min", 500.0)
    ev.price_max = overrides.get("price_max", 1500.0)
    ev.image_url = None
    ev.max_tickets = None
    ev.created_at = "2026-03-10T00:00:00"
    ev.updated_at = None
    ev.category = None
    return ev


def _make_category_mock(
    category_id: uuid.UUID | None = None,
    tenant_id: str = TENANT_ID,
    **overrides,
):
    cat = MagicMock()
    cat.id = category_id or uuid.uuid4()
    cat.tenant_id = uuid.UUID(tenant_id)
    cat.name = overrides.get("name", "Танцы")
    cat.color = overrides.get("color", "#e74c3c")
    cat.icon = overrides.get("icon", None)
    cat.created_at = "2026-03-10T00:00:00"
    return cat


# ==========================================
# Event CRUD
# ==========================================

class TestCreateEvent:
    @pytest.mark.asyncio
    async def test_create_success(self, client, mock_db):
        event_mock = _make_event_mock()

        async def side_effect(instance):
            for attr in ("id", "tenant_id", "title", "description", "category_id",
                         "address", "city", "latitude", "longitude", "location",
                         "start_date", "end_date", "price_min", "price_max",
                         "image_url", "max_tickets", "created_at", "updated_at", "category"):
                setattr(instance, attr, getattr(event_mock, attr))

        mock_db.refresh.side_effect = side_effect

        resp = await client.post(
            "/",
            json={
                "title": "Тестовое событие",
                "start_date": "2026-06-01T20:00:00",
                "city": "Москва",
                "address": "ул. Тестовая 1",
                "latitude": 55.75,
                "longitude": 37.62,
                "price_min": 500,
                "price_max": 1500,
            },
            headers=AUTH_HEADER,
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["title"] == "Тестовое событие"
        assert data["city"] == "Москва"

    @pytest.mark.asyncio
    async def test_create_missing_title(self, client):
        resp = await client.post(
            "/",
            json={"start_date": "2026-06-01T20:00:00"},
            headers=AUTH_HEADER,
        )
        assert resp.status_code == 422


class TestGetEvent:
    @pytest.mark.asyncio
    async def test_get_success(self, client, mock_db):
        event_mock = _make_event_mock()
        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = event_mock
        mock_db.execute.return_value = result_mock

        resp = await client.get(f"/{event_mock.id}")
        assert resp.status_code == 200
        assert resp.json()["title"] == "Тестовое событие"

    @pytest.mark.asyncio
    async def test_get_not_found(self, client, mock_db):
        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = None
        mock_db.execute.return_value = result_mock

        resp = await client.get(f"/{uuid.uuid4()}")
        assert resp.status_code == 404


class TestUpdateEvent:
    @pytest.mark.asyncio
    async def test_update_success(self, client, mock_db):
        event_mock = _make_event_mock(tenant_id=TENANT_ID)
        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = event_mock
        mock_db.execute.return_value = result_mock

        async def refresh_side(instance):
            instance.title = "Обновлённое"

        mock_db.refresh.side_effect = refresh_side

        resp = await client.put(
            f"/{event_mock.id}",
            json={"title": "Обновлённое"},
            headers=AUTH_HEADER,
        )
        assert resp.status_code == 200

    @pytest.mark.asyncio
    async def test_update_not_found(self, client, mock_db):
        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = None
        mock_db.execute.return_value = result_mock

        resp = await client.put(
            f"/{uuid.uuid4()}",
            json={"title": "Новый"},
            headers=AUTH_HEADER,
        )
        assert resp.status_code == 404


class TestDeleteEvent:
    @pytest.mark.asyncio
    async def test_delete_success(self, client, mock_db):
        event_mock = _make_event_mock(tenant_id=TENANT_ID)
        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = event_mock
        mock_db.execute.return_value = result_mock

        resp = await client.delete(f"/{event_mock.id}", headers=AUTH_HEADER)
        assert resp.status_code == 204

    @pytest.mark.asyncio
    async def test_delete_not_found(self, client, mock_db):
        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = None
        mock_db.execute.return_value = result_mock

        resp = await client.delete(f"/{uuid.uuid4()}", headers=AUTH_HEADER)
        assert resp.status_code == 404


# ==========================================
# Categories
# ==========================================

class TestCategories:
    @pytest.mark.asyncio
    async def test_create_category(self, client, mock_db):
        cat_mock = _make_category_mock()

        async def side_effect(instance):
            for attr in ("id", "tenant_id", "name", "color", "icon", "created_at"):
                setattr(instance, attr, getattr(cat_mock, attr))

        mock_db.refresh.side_effect = side_effect

        resp = await client.post(
            "/categories/",
            json={"name": "Танцы", "color": "#e74c3c"},
            headers=AUTH_HEADER,
        )
        assert resp.status_code == 201
        assert resp.json()["name"] == "Танцы"

    @pytest.mark.asyncio
    async def test_list_categories(self, client, mock_db):
        cat1 = _make_category_mock(name="Танцы")
        cat2 = _make_category_mock(name="Музыка")

        scalars_mock = MagicMock()
        scalars_mock.all.return_value = [cat1, cat2]
        result_mock = MagicMock()
        result_mock.scalars.return_value = scalars_mock
        mock_db.execute.return_value = result_mock

        resp = await client.get("/categories/", headers=AUTH_HEADER)
        assert resp.status_code == 200
        assert len(resp.json()) == 2

    @pytest.mark.asyncio
    async def test_delete_category_not_found(self, client, mock_db):
        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = None
        mock_db.execute.return_value = result_mock

        resp = await client.delete(f"/categories/{uuid.uuid4()}", headers=AUTH_HEADER)
        assert resp.status_code == 404


# ==========================================
# List / Filters
# ==========================================

class TestListEvents:
    @pytest.mark.asyncio
    async def test_list_published(self, client, mock_db):
        ev1 = _make_event_mock()
        ev2 = _make_event_mock()

        scalars_mock = MagicMock()
        scalars_mock.all.return_value = [ev1, ev2]
        result_mock = MagicMock()
        result_mock.scalars.return_value = scalars_mock

        count_mock = MagicMock()
        count_mock.scalar.return_value = 2

        mock_db.execute.side_effect = [count_mock, result_mock]

        resp = await client.get("/")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] == 2
        assert len(data["items"]) == 2

    @pytest.mark.asyncio
    async def test_list_with_pagination(self, client, mock_db):
        scalars_mock = MagicMock()
        scalars_mock.all.return_value = []
        result_mock = MagicMock()
        result_mock.scalars.return_value = scalars_mock

        count_mock = MagicMock()
        count_mock.scalar.return_value = 0

        mock_db.execute.side_effect = [count_mock, result_mock]

        resp = await client.get("/?page=1&per_page=10")
        assert resp.status_code == 200
        assert resp.json()["page"] == 1
        assert resp.json()["per_page"] == 10


class TestTenantIsolation:
    @pytest.mark.asyncio
    async def test_cannot_update_other_tenant_event(self, client, mock_db):
        other_tenant = str(uuid.uuid4())
        event_mock = _make_event_mock(tenant_id=other_tenant)
        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = event_mock
        mock_db.execute.return_value = result_mock

        resp = await client.put(
            f"/{event_mock.id}",
            json={"title": "Хак"},
            headers=AUTH_HEADER,
        )
        assert resp.status_code == 404


# ==========================================
# Auth
# ==========================================

class TestAuth:
    @pytest.mark.asyncio
    async def test_no_auth(self, client):
        resp = await client.post("/", json={"title": "X", "start_date": "2026-06-01T20:00:00"})
        assert resp.status_code in (401, 403)
