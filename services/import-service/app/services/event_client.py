import logging
import uuid

import httpx

from app.config import settings

logger = logging.getLogger(__name__)


class EventClient:
    @staticmethod
    async def create_event(token: str, event_data: dict) -> uuid.UUID | None:
        async with httpx.AsyncClient(timeout=30.0) as client:
            try:
                response = await client.post(
                    f"{settings.event_service_url}/",
                    json=event_data,
                    headers={"Authorization": f"Bearer {token}"},
                )
                if response.status_code == 201:
                    data = response.json()
                    return uuid.UUID(data["id"])
                logger.warning(
                    "Event creation failed: %s %s",
                    response.status_code,
                    response.text,
                )
                return None
            except httpx.HTTPError:
                logger.exception("Failed to call event service")
                return None
