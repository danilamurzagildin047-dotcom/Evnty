import uuid

import httpx

from app.config import settings


class WidgetAPIKeyService:
    """Автоматическое управление API-ключом виджета через auth-service."""

    AUTO_KEY_NAME = "Widget Auto Key"

    @staticmethod
    async def create_key(user_token: str, tenant_id: uuid.UUID, allowed_domains: list[str]) -> tuple[uuid.UUID, str]:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                f"{settings.auth_service_url}/api-keys",
                params={"tenant_id": str(tenant_id)},
                headers={"Authorization": f"Bearer {user_token}"},
                json={
                    "name": WidgetAPIKeyService.AUTO_KEY_NAME,
                    "allowed_domains": allowed_domains,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            return uuid.UUID(data["id"]), data["key"]

    @staticmethod
    async def update_domains(user_token: str, key_id: uuid.UUID, allowed_domains: list[str]) -> bool:
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.patch(
                    f"{settings.auth_service_url}/api-keys/{key_id}/domains",
                    headers={"Authorization": f"Bearer {user_token}"},
                    json={"allowed_domains": allowed_domains},
                )
                return resp.status_code == 200
        except httpx.HTTPError:
            return False

    @staticmethod
    async def ensure_key(
        user_token: str,
        tenant_id: uuid.UUID,
        allowed_domains: list[str],
        current_key_id: uuid.UUID | None,
        current_key: str | None,
    ) -> tuple[uuid.UUID, str]:
        if current_key_id and current_key:
            ok = await WidgetAPIKeyService.update_domains(user_token, current_key_id, allowed_domains)
            if ok:
                return current_key_id, current_key

        key_id, raw_key = await WidgetAPIKeyService.create_key(user_token, tenant_id, allowed_domains)
        return key_id, raw_key
