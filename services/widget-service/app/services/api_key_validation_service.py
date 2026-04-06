import uuid

import httpx

from app.config import settings


class APIKeyValidationService:
    """Валидация API ключей через Auth Service."""

    @staticmethod
    async def validate(api_key: str, origin: str | None = None) -> tuple[bool, uuid.UUID | None]:
        params: dict[str, str] = {"key": api_key}
        if origin:
            params["origin"] = origin

        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.post(
                    f"{settings.auth_service_url}/api-keys/validate",
                    params=params,
                )
                if resp.status_code == 200:
                    data = resp.json()
                    tenant_id = None
                    if data.get("tenant_id"):
                        tenant_id = uuid.UUID(data["tenant_id"])
                    return data.get("valid", False), tenant_id
        except httpx.HTTPError:
            pass

        return False, None
