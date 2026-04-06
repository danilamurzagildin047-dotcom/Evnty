import uuid
from decimal import Decimal
from time import time
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from jose import jwt

from app.config import settings
from app.models.order import OrderStatus

ALGORITHM = settings.jwt_algorithm
SECRET = settings.jwt_secret_key

USER_ID = str(uuid.uuid4())
EVENT_ID = str(uuid.uuid4())


def _make_token(user_id: str = USER_ID) -> str:
    return jwt.encode(
        {
            "user_id": user_id,
            "email": "test@example.com",
            "type": "access",
            "exp": int(time()) + 3600,
        },
        SECRET,
        algorithm=ALGORITHM,
    )


AUTH_HEADER = {"Authorization": f"Bearer {_make_token()}"}


def _make_category_mock(
    category_id: uuid.UUID | None = None,
    event_id: str = EVENT_ID,
    **overrides,
):
    cat = MagicMock()
    cat.id = category_id or uuid.uuid4()
    cat.event_id = uuid.UUID(event_id)
    cat.name = overrides.get("name", "Стандарт")
    cat.price = overrides.get("price", Decimal("1000.00"))
    cat.max_quantity = overrides.get("max_quantity", 100)
    cat.sold_count = overrides.get("sold_count", 0)
    cat.is_active = overrides.get("is_active", True)
    cat.created_at = "2026-03-10T00:00:00"
    return cat


def _make_order_mock(
    order_id: uuid.UUID | None = None,
    event_id: str = EVENT_ID,
    **overrides,
):
    order = MagicMock()
    order.id = order_id or uuid.uuid4()
    order.event_id = uuid.UUID(event_id)
    order.tenant_id = uuid.UUID(USER_ID)
    order.customer_email = overrides.get("customer_email", "test@example.com")
    order.customer_name = overrides.get("customer_name", "Тест Тестов")
    order.customer_phone = overrides.get("customer_phone", None)
    order.total_amount = overrides.get("total_amount", Decimal("2000.00"))
    order.status = overrides.get("status", OrderStatus.PENDING)
    order.payment_id = overrides.get("payment_id", "pay_123")
    order.items_data = overrides.get("items_data", [])
    order.updated_at = None
    order.created_at = "2026-03-10T00:00:00"
    return order


def _make_ticket_mock(
    ticket_id: uuid.UUID | None = None,
    order_id: uuid.UUID | None = None,
    **overrides,
):
    ticket = MagicMock()
    ticket.id = ticket_id or uuid.uuid4()
    ticket.order_id = order_id or uuid.uuid4()
    ticket.ticket_category_id = overrides.get("ticket_category_id", uuid.uuid4())
    ticket.qr_code_url = overrides.get("qr_code_url", "http://s3/qr.png")
    ticket.qr_data = overrides.get("qr_data", "EVL-abc12345-0-deadbeef")
    ticket.is_used = overrides.get("is_used", False)
    ticket.used_at = overrides.get("used_at", None)
    ticket.created_at = "2026-03-10T00:00:00"
    return ticket


# ==========================================
# 1. Создание категорий билетов
# ==========================================
class TestCreateCategory:
    @pytest.mark.asyncio
    async def test_create_category_success(self, client, mock_db):
        cat_mock = _make_category_mock()

        async def side_effect(instance):
            for attr in (
                "id", "event_id", "name", "price", "max_quantity",
                "sold_count", "is_active", "created_at",
            ):
                setattr(instance, attr, getattr(cat_mock, attr))

        mock_db.refresh.side_effect = side_effect

        resp = await client.post(
            "/categories/",
            json={
                "event_id": EVENT_ID,
                "name": "Стандарт",
                "price": 1000.0,
                "max_quantity": 100,
            },
            headers=AUTH_HEADER,
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["name"] == "Стандарт"
        assert float(data["price"]) == 1000.0


# ==========================================
# 2. Создание заказа (успех)
# ==========================================
class TestCreateOrder:
    @pytest.mark.asyncio
    @patch("app.services.order_service.YooKassaService.create_payment")
    async def test_create_order_success(self, mock_payment, client, mock_db):
        cat_id = uuid.uuid4()
        cat_mock = _make_category_mock(
            category_id=cat_id, max_quantity=100, sold_count=0
        )

        result_cat = MagicMock()
        result_cat.scalar_one_or_none.return_value = cat_mock
        mock_db.execute.return_value = result_cat

        order_mock = _make_order_mock(
            items_data=[{"category_id": str(cat_id), "quantity": 2}]
        )

        async def refresh_side(instance):
            for attr in (
                "id", "event_id", "tenant_id", "customer_email",
                "customer_name", "customer_phone", "total_amount",
                "status", "payment_id", "items_data", "updated_at", "created_at",
            ):
                setattr(instance, attr, getattr(order_mock, attr))

        mock_db.refresh.side_effect = refresh_side

        mock_payment.return_value = {
            "id": "pay_123",
            "confirmation": {"confirmation_url": "https://yookassa.ru/pay"},
        }

        resp = await client.post(
            "/orders/",
            json={
                "event_id": EVENT_ID,
                "customer_email": "test@example.com",
                "customer_name": "Тест Тестов",
                "items": [{"ticket_category_id": str(cat_id), "quantity": 2}],
            },
        )
        assert resp.status_code == 201
        data = resp.json()
        assert "order_id" in data
        assert data["confirmation_url"] == "https://yookassa.ru/pay"


# ==========================================
# 3. Создание заказа (нет билетов → 409)
# ==========================================
class TestCreateOrderNoTickets:
    @pytest.mark.asyncio
    async def test_create_order_no_tickets(self, client, mock_db):
        cat_id = uuid.uuid4()
        cat_mock = _make_category_mock(
            category_id=cat_id, max_quantity=10, sold_count=10
        )
        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = cat_mock
        mock_db.execute.return_value = result_mock

        resp = await client.post(
            "/orders/",
            json={
                "event_id": EVENT_ID,
                "customer_email": "test@example.com",
                "customer_name": "Тест Тестов",
                "items": [{"ticket_category_id": str(cat_id), "quantity": 1}],
            },
        )
        assert resp.status_code == 409


# ==========================================
# 4. Webhook обработка (оплата подтверждена)
# ==========================================
class TestWebhook:
    @pytest.mark.asyncio
    @patch("app.services.order_service.RabbitMQService.publish_ticket_purchased")
    @patch("app.services.order_service.StorageService.upload_qr")
    async def test_webhook_paid(self, mock_upload, mock_rabbit, client, mock_db):
        order_id = uuid.uuid4()
        cat_id = uuid.uuid4()

        order_mock = _make_order_mock(
            order_id=order_id,
            status=OrderStatus.PENDING,
            items_data=[{"category_id": str(cat_id), "quantity": 1}],
        )
        cat_mock = _make_category_mock(category_id=cat_id, sold_count=0)

        call_count = 0

        def execute_side_effect(*args, **kwargs):
            nonlocal call_count
            call_count += 1
            result = MagicMock()
            if call_count == 1:
                # get order by id
                result.scalar_one_or_none.return_value = order_mock
            elif call_count == 2:
                # list categories by event
                scalars_mock = MagicMock()
                scalars_mock.all.return_value = [cat_mock]
                result.scalars.return_value = scalars_mock
            elif call_count == 3:
                # list tickets by order (empty)
                scalars_mock = MagicMock()
                scalars_mock.all.return_value = []
                result.scalars.return_value = scalars_mock
            elif call_count == 4:
                # increment sold - get_by_id
                result.scalar_one_or_none.return_value = cat_mock
            else:
                result.scalar_one_or_none.return_value = None
            return result

        mock_db.execute = AsyncMock(side_effect=execute_side_effect)
        mock_upload.return_value = "http://s3/qr/test.png"
        mock_rabbit.return_value = None

        mock_db.refresh.side_effect = AsyncMock()

        resp = await client.post(
            "/orders/webhook",
            json={
                "type": "notification",
                "event": "payment.succeeded",
                "object": {
                    "id": "pay_123",
                    "status": "succeeded",
                    "metadata": {"order_id": str(order_id)},
                },
            },
        )
        assert resp.status_code == 200
        assert resp.json()["status"] == "ok"


# ==========================================
# 5. Верификация QR (успех)
# ==========================================
class TestVerifyQR:
    @pytest.mark.asyncio
    async def test_verify_success(self, client, mock_db):
        order_id = uuid.uuid4()
        cat_id = uuid.uuid4()

        ticket_mock = _make_ticket_mock(
            order_id=order_id,
            ticket_category_id=cat_id,
            qr_data="EVL-abc12345-0-deadbeef",
            is_used=False,
        )

        order_mock = _make_order_mock(
            order_id=order_id, status=OrderStatus.PAID
        )

        cat_mock = _make_category_mock(category_id=cat_id)

        call_count = 0

        def execute_side_effect(*args, **kwargs):
            nonlocal call_count
            call_count += 1
            result = MagicMock()
            if call_count == 1:
                # get ticket by qr_data
                result.scalar_one_or_none.return_value = ticket_mock
            elif call_count == 2:
                # get order by id
                result.scalar_one_or_none.return_value = order_mock
            elif call_count == 3:
                # get category by id
                result.scalar_one_or_none.return_value = cat_mock
            else:
                result.scalar_one_or_none.return_value = None
            return result

        mock_db.execute = AsyncMock(side_effect=execute_side_effect)

        resp = await client.post(
            "/tickets/verify/EVL-abc12345-0-deadbeef",
            headers=AUTH_HEADER,
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["valid"] is True
        assert data["message"] == "Билет действителен"


# ==========================================
# 6. Верификация QR (уже использован)
# ==========================================
class TestVerifyQRUsed:
    @pytest.mark.asyncio
    async def test_verify_already_used(self, client, mock_db):
        ticket_mock = _make_ticket_mock(is_used=True)
        result_mock = MagicMock()
        result_mock.scalar_one_or_none.return_value = ticket_mock
        mock_db.execute.return_value = result_mock

        resp = await client.post(
            "/tickets/verify/EVL-abc12345-0-deadbeef",
            headers=AUTH_HEADER,
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["valid"] is False
        assert "использован" in data["message"]


# ==========================================
# 7. Статистика
# ==========================================
class TestStats:
    @pytest.mark.asyncio
    async def test_get_stats(self, client, mock_db):
        cat1 = _make_category_mock(
            name="Стандарт", max_quantity=100, sold_count=50,
            price=Decimal("1000.00"),
        )
        cat2 = _make_category_mock(
            name="VIP", max_quantity=20, sold_count=10,
            price=Decimal("3000.00"),
        )

        scalars_mock = MagicMock()
        scalars_mock.all.return_value = [cat1, cat2]
        result_mock = MagicMock()
        result_mock.scalars.return_value = scalars_mock
        mock_db.execute.return_value = result_mock

        resp = await client.get(
            f"/tickets/stats?event_id={EVENT_ID}",
            headers=AUTH_HEADER,
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total_tickets"] == 120
        assert data["sold_tickets"] == 60
        assert data["total_revenue"] == 80000.0
        assert len(data["categories"]) == 2
