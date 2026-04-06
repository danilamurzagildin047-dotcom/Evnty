import uuid
from datetime import datetime
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

from app.main import app
from app.models.widget_config import WidgetConfig


TEST_USER_ID = uuid.uuid4()
TEST_TENANT_ID = uuid.uuid4()
TEST_API_KEY = "evnt_test_key_12345"


def _make_token_payload():
    return {"user_id": str(TEST_USER_ID), "email": "test@test.com", "type": "access"}


def _make_widget_config(tenant_id: uuid.UUID | None = None) -> MagicMock:
    config = MagicMock(spec=WidgetConfig)
    config.id = uuid.uuid4()
    config.tenant_id = tenant_id or TEST_TENANT_ID
    config.primary_color = "#3498db"
    config.marker_icon = None
    config.map_center_lat = 55.7558
    config.map_center_lon = 37.6173
    config.map_zoom = 10
    config.enabled_filters = ["date", "category", "city", "price"]
    config.show_list = True
    config.show_search = True
    config.max_events = 100
    config.custom_css = None
    config.created_at = datetime(2025, 1, 1)
    config.updated_at = None
    return config


# =========================
# Admin: Create Config
# =========================

@pytest.mark.asyncio
async def test_create_config(client: AsyncClient, mock_db):
    """Тест создания конфигурации виджета."""
    mock_config = _make_widget_config(TEST_USER_ID)

    # get_by_tenant_id returns None (no existing config)
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = None
    mock_db.execute.return_value = mock_result

    mock_db.refresh.side_effect = lambda obj: _apply_config_fields(obj, mock_config)

    with patch("app.middleware.auth.jwt.decode", return_value=_make_token_payload()):
        resp = await client.post(
            "/config/",
            json={"primary_color": "#ff0000", "map_zoom": 12},
            headers={"Authorization": "Bearer fake_token"},
        )

    assert resp.status_code == 201


@pytest.mark.asyncio
async def test_get_config(client: AsyncClient, mock_db):
    """Тест получения конфигурации виджета."""
    mock_config = _make_widget_config(TEST_USER_ID)

    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = mock_config
    mock_db.execute.return_value = mock_result

    with patch("app.middleware.auth.jwt.decode", return_value=_make_token_payload()):
        resp = await client.get(
            "/config/",
            headers={"Authorization": "Bearer fake_token"},
        )

    assert resp.status_code == 200
    data = resp.json()
    assert data["primary_color"] == "#3498db"
    assert data["map_zoom"] == 10


@pytest.mark.asyncio
async def test_update_config(client: AsyncClient, mock_db):
    """Тест обновления конфигурации виджета."""
    mock_config = _make_widget_config(TEST_USER_ID)

    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = mock_config
    mock_db.execute.return_value = mock_result

    with patch("app.middleware.auth.jwt.decode", return_value=_make_token_payload()):
        resp = await client.put(
            "/config/",
            json={"primary_color": "#00ff00"},
            headers={"Authorization": "Bearer fake_token"},
        )

    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_delete_config(client: AsyncClient, mock_db):
    """Тест удаления конфигурации виджета."""
    mock_config = _make_widget_config(TEST_USER_ID)

    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = mock_config
    mock_db.execute.return_value = mock_result

    with patch("app.middleware.auth.jwt.decode", return_value=_make_token_payload()):
        resp = await client.delete(
            "/config/",
            headers={"Authorization": "Bearer fake_token"},
        )

    assert resp.status_code == 204


# =========================
# Public: Widget JS
# =========================

@pytest.mark.asyncio
async def test_widget_js_valid_key(client: AsyncClient):
    """Тест генерации widget.js с валидным ключом."""
    with patch(
        "app.services.api_key_validation_service.APIKeyValidationService.validate",
        new_callable=AsyncMock,
        return_value=(True, TEST_TENANT_ID),
    ):
        resp = await client.get(f"/widget.js?key={TEST_API_KEY}")

    assert resp.status_code == 200
    assert "application/javascript" in resp.headers["content-type"]
    assert "eventlist-widget" in resp.text
    assert TEST_API_KEY in resp.text


@pytest.mark.asyncio
async def test_widget_js_invalid_key(client: AsyncClient):
    """Тест: невалидный API Key → 403."""
    with patch(
        "app.services.api_key_validation_service.APIKeyValidationService.validate",
        new_callable=AsyncMock,
        return_value=(False, None),
    ):
        resp = await client.get("/widget.js?key=invalid_key")

    assert resp.status_code == 403


# =========================
# Public: /init
# =========================

@pytest.mark.asyncio
async def test_widget_init(client: AsyncClient, mock_db):
    """Тест инициализации виджета."""
    mock_config = _make_widget_config(TEST_TENANT_ID)

    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = mock_config
    mock_db.execute.return_value = mock_result

    with patch(
        "app.services.api_key_validation_service.APIKeyValidationService.validate",
        new_callable=AsyncMock,
        return_value=(True, TEST_TENANT_ID),
    ):
        resp = await client.get(
            "/init",
            headers={"X-API-Key": TEST_API_KEY},
        )

    assert resp.status_code == 200
    data = resp.json()
    assert data["primary_color"] == "#3498db"
    assert data["show_list"] is True


@pytest.mark.asyncio
async def test_widget_init_invalid_origin(client: AsyncClient, mock_redis):
    """Тест: невалидный Origin → 403."""
    with patch(
        "app.services.api_key_validation_service.APIKeyValidationService.validate",
        new_callable=AsyncMock,
        return_value=(False, None),
    ):
        resp = await client.get(
            "/init",
            headers={"X-API-Key": TEST_API_KEY, "Origin": "https://evil.com"},
        )

    assert resp.status_code == 403


# =========================
# Public: /events
# =========================

@pytest.mark.asyncio
async def test_widget_events(client: AsyncClient, mock_db):
    """Тест получения событий через виджет."""
    mock_events_response = {
        "items": [{"id": str(uuid.uuid4()), "title": "Test Event"}],
        "total": 1,
        "page": 1,
        "per_page": 50,
    }

    with (
        patch(
            "app.services.api_key_validation_service.APIKeyValidationService.validate",
            new_callable=AsyncMock,
            return_value=(True, TEST_TENANT_ID),
        ),
        patch("httpx.AsyncClient.get", new_callable=AsyncMock) as mock_get,
    ):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = mock_events_response
        mock_resp.raise_for_status = MagicMock()
        mock_get.return_value = mock_resp

        resp = await client.get(
            "/events",
            headers={"X-API-Key": TEST_API_KEY},
        )

    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 1


# =========================
# Rate Limiting
# =========================

@pytest.mark.asyncio
async def test_rate_limiting(client: AsyncClient, mock_db, mock_redis):
    """Тест: превышение лимита → 429."""
    # Симулируем превышение лимита
    mock_redis.incr.return_value = 101

    with patch(
        "app.services.api_key_validation_service.APIKeyValidationService.validate",
        new_callable=AsyncMock,
        return_value=(True, TEST_TENANT_ID),
    ):
        resp = await client.get(
            "/init",
            headers={"X-API-Key": TEST_API_KEY},
        )

    assert resp.status_code == 429


# =========================
# Public: /config
# =========================

@pytest.mark.asyncio
async def test_widget_config_public(client: AsyncClient, mock_db):
    """Тест получения публичного конфига."""
    mock_config = _make_widget_config(TEST_TENANT_ID)

    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = mock_config
    mock_db.execute.return_value = mock_result

    with patch(
        "app.services.api_key_validation_service.APIKeyValidationService.validate",
        new_callable=AsyncMock,
        return_value=(True, TEST_TENANT_ID),
    ):
        resp = await client.get(
            "/config",
            headers={"X-API-Key": TEST_API_KEY},
        )

    assert resp.status_code == 200
    data = resp.json()
    assert data["map_zoom"] == 10


@pytest.mark.asyncio
async def test_health(client: AsyncClient):
    """Тест health endpoint."""
    resp = await client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["service"] == "widget-service"


# =========================
# Helpers
# =========================

def _apply_config_fields(obj, mock_config):
    """Помощник для имитации db.refresh."""
    obj.id = mock_config.id
    obj.tenant_id = mock_config.tenant_id
    obj.primary_color = mock_config.primary_color
    obj.marker_icon = mock_config.marker_icon
    obj.map_center_lat = mock_config.map_center_lat
    obj.map_center_lon = mock_config.map_center_lon
    obj.map_zoom = mock_config.map_zoom
    obj.enabled_filters = mock_config.enabled_filters
    obj.show_list = mock_config.show_list
    obj.show_search = mock_config.show_search
    obj.max_events = mock_config.max_events
    obj.custom_css = mock_config.custom_css
    obj.created_at = mock_config.created_at
    obj.updated_at = mock_config.updated_at
