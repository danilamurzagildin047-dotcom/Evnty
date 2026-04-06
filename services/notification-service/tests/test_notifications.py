import asyncio
import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
import pytest_asyncio

from app.services.consumer_service import ConsumerService, MAX_RETRIES
from app.services.notification_service import NotificationService


# ============================================================
# Тест 1: purchase event → email отправлен
# ============================================================
@pytest.mark.asyncio(loop_scope="session")
async def test_handle_ticket_purchased_sends_email():
    payload = {
        "email": "buyer@example.com",
        "order_id": "ORD-001",
        "event_title": "Концерт",
        "event_date": "2025-01-15",
        "event_address": "Москва, ул. Примерная, 1",
        "tickets": [
            {"ticket_type": "VIP", "code": "ABC123", "qr_url": "https://example.com/qr/1"}
        ],
    }

    with patch("app.services.notification_service.SMTPClient.send_email", new_callable=AsyncMock) as mock_send:
        await NotificationService.handle_ticket_purchased(payload)

        mock_send.assert_called_once()
        call_args = mock_send.call_args
        assert call_args[0][0] == "buyer@example.com"
        assert "ORD-001" in call_args[0][1]
        assert "Концерт" in call_args[0][2]



# ============================================================
# Тест 2: register → welcome email отправлен
# ============================================================
@pytest.mark.asyncio(loop_scope="session")
async def test_handle_user_registered_sends_welcome():
    payload = {
        "email": "newuser@example.com",
        "first_name": "Иван",
    }

    with patch("app.services.notification_service.SMTPClient.send_email", new_callable=AsyncMock) as mock_send:
        await NotificationService.handle_user_registered(payload)

        mock_send.assert_called_once()
        call_args = mock_send.call_args
        assert call_args[0][0] == "newuser@example.com"
        assert "Добро пожаловать" in call_args[0][1]
        assert "Иван" in call_args[0][2]


# ============================================================
# Тест 4: retry при ошибке SMTP
# ============================================================
@pytest.mark.asyncio(loop_scope="session")
async def test_retry_on_smtp_error():
    """Проверяем, что при ошибке сообщение переотправляется в очередь с увеличенным retry_count."""
    consumer = ConsumerService()

    failing_handler = AsyncMock(side_effect=Exception("SMTP connection refused"))
    consumer.register("test.queue", failing_handler)

    # Имитируем входящее сообщение
    message = MagicMock()
    message.body = json.dumps({"email": "test@example.com"}).encode()
    message.routing_key = "test.queue"
    message.headers = {"x-retry-count": 0}

    process_ctx = AsyncMock()
    process_ctx.__aenter__ = AsyncMock(return_value=None)
    process_ctx.__aexit__ = AsyncMock(return_value=False)
    message.process = MagicMock(return_value=process_ctx)

    # Мокаем _retry чтобы проверить вызов
    with patch.object(consumer, "_retry", new_callable=AsyncMock) as mock_retry:
        callback = consumer._make_callback(failing_handler)
        await callback(message)

        mock_retry.assert_called_once()
        call_args = mock_retry.call_args
        assert call_args[0][2] == 1  # retry_count = 1


# ============================================================
# Тест 5: dead letter queue при 3 failed attempts
# ============================================================
@pytest.mark.asyncio(loop_scope="session")
async def test_dlq_after_max_retries():
    """Проверяем, что после MAX_RETRIES попыток сообщение не переотправляется (уходит в DLQ)."""
    consumer = ConsumerService()

    failing_handler = AsyncMock(side_effect=Exception("Persistent failure"))
    consumer.register("test.queue", failing_handler)

    message = MagicMock()
    message.body = json.dumps({"email": "test@example.com"}).encode()
    message.routing_key = "test.queue"
    message.headers = {"x-retry-count": MAX_RETRIES - 1}  # Последняя попытка

    process_ctx = AsyncMock()
    process_ctx.__aenter__ = AsyncMock(return_value=None)
    process_ctx.__aexit__ = AsyncMock(return_value=False)
    message.process = MagicMock(return_value=process_ctx)

    with patch.object(consumer, "_retry", new_callable=AsyncMock) as mock_retry:
        callback = consumer._make_callback(failing_handler)
        await callback(message)

        # _retry НЕ должен быть вызван — сообщение уходит в DLQ
        mock_retry.assert_not_called()

    # handler вызван — значит попытка обработки была
    failing_handler.assert_called_once()
