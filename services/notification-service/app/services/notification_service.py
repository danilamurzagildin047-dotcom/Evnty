import logging
from typing import Any

from app.config import settings
from app.services.smtp_client import SMTPClient
from app.services.template_service import render_template

logger = logging.getLogger(__name__)


class NotificationService:
    @staticmethod
    async def handle_user_registered(payload: dict[str, Any]) -> None:
        email = payload["email"]
        first_name = payload.get("first_name", "")
        html = render_template(
            "welcome.html",
            first_name=first_name,
            frontend_url=settings.frontend_url,
        )
        await SMTPClient.send_email(email, "Добро пожаловать в EventList!", html)
        logger.info("Welcome email sent to %s", email)

    @staticmethod
    async def handle_ticket_purchased(payload: dict[str, Any]) -> None:
        email = payload["email"]
        html = render_template(
            "ticket_purchased.html",
            order_id=payload["order_id"],
            event_title=payload.get("event_title", ""),
            event_date=payload.get("event_date", ""),
            event_address=payload.get("event_address", ""),
            tickets=payload.get("tickets", []),
        )
        await SMTPClient.send_email(email, f"Заказ #{payload['order_id']} оплачен!", html)
        logger.info("Purchase email sent to %s for order %s", email, payload["order_id"])


