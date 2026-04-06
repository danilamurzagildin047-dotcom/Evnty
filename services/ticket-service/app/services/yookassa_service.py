import logging
import uuid

import httpx

from app.config import settings

logger = logging.getLogger(__name__)


class YooKassaService:
    @staticmethod
    async def create_payment(
        order_id: uuid.UUID,
        amount: float,
        description: str,
        shop_id: str | None = None,
        secret_key: str | None = None,
    ) -> dict:
        if settings.yookassa_mock:
            mock_url = (
                f"{settings.yookassa_mock_base_url}"
                f"/api/tickets/orders/{order_id}/mock-pay"
            )
            return {
                "id": f"mock_{order_id}",
                "confirmation": {"confirmation_url": mock_url},
            }

        effective_shop_id = shop_id or settings.yookassa_shop_id
        effective_secret_key = secret_key or settings.yookassa_secret_key

        url = "https://api.yookassa.ru/v3/payments"
        return_url = settings.yookassa_return_url.format(order_id=order_id)

        payload = {
            "amount": {"value": f"{amount:.2f}", "currency": "RUB"},
            "confirmation": {"type": "redirect", "return_url": return_url},
            "capture": True,
            "description": description,
            "metadata": {"order_id": str(order_id)},
        }

        async with httpx.AsyncClient() as client:
            response = await client.post(
                url,
                json=payload,
                auth=(effective_shop_id, effective_secret_key),
                headers={"Idempotence-Key": str(uuid.uuid4())},
            )
            response.raise_for_status()
            return response.json()

    @staticmethod
    async def get_payment(
        payment_id: str,
        shop_id: str | None = None,
        secret_key: str | None = None,
    ) -> dict:
        """Получить статус платежа из YooKassa."""
        effective_shop_id = shop_id or settings.yookassa_shop_id
        effective_secret_key = secret_key or settings.yookassa_secret_key
        url = f"https://api.yookassa.ru/v3/payments/{payment_id}"
        async with httpx.AsyncClient() as client:
            response = await client.get(
                url,
                auth=(effective_shop_id, effective_secret_key),
            )
            response.raise_for_status()
            return response.json()

    @staticmethod
    async def create_refund(
        payment_id: str,
        amount: float,
        shop_id: str | None = None,
        secret_key: str | None = None,
    ) -> dict:
        url = "https://api.yookassa.ru/v3/refunds"

        effective_shop_id = shop_id or settings.yookassa_shop_id
        effective_secret_key = secret_key or settings.yookassa_secret_key

        payload = {
            "payment_id": payment_id,
            "amount": {"value": f"{amount:.2f}", "currency": "RUB"},
        }

        async with httpx.AsyncClient() as client:
            response = await client.post(
                url,
                json=payload,
                auth=(effective_shop_id, effective_secret_key),
                headers={"Idempotence-Key": str(uuid.uuid4())},
            )
            response.raise_for_status()
            return response.json()
