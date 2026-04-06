import uuid

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.widget_config import WidgetConfig
from app.repositories.widget_config_repository import WidgetConfigRepository
from app.schemas.widget import WidgetConfigCreate, WidgetConfigUpdate
from app.services.widget_api_key_service import WidgetAPIKeyService


class WidgetService:
    def __init__(self, db: AsyncSession):
        self.repo = WidgetConfigRepository(db)

    @staticmethod
    def _normalize_domains(domains: list[str]) -> list[str]:
        return [d.strip() for d in domains if d and d.strip()]

    @staticmethod
    def _ensure_domains_required(domains: list[str]) -> list[str]:
        normalized = WidgetService._normalize_domains(domains)
        if not normalized:
            raise HTTPException(422, "Нужно указать хотя бы один разрешенный домен")
        return normalized

    async def _ensure_embed_api_key(self, config: WidgetConfig, user_token: str) -> WidgetConfig:
        domains = self._ensure_domains_required(config.allowed_domains or [])
        key_id, raw_key = await WidgetAPIKeyService.ensure_key(
            user_token=user_token,
            tenant_id=config.tenant_id,
            allowed_domains=domains,
            current_key_id=config.embed_api_key_id,
            current_key=config.embed_api_key,
        )
        config.allowed_domains = domains
        config.embed_api_key_id = key_id
        config.embed_api_key = raw_key
        await self.repo.db.commit()
        await self.repo.db.refresh(config)
        return config

    # ── Multi-widget CRUD ──

    async def list_widgets(self, tenant_id: uuid.UUID) -> list[WidgetConfig]:
        return await self.repo.list_by_tenant_id(tenant_id)

    async def create_config(
        self, tenant_id: uuid.UUID, data: WidgetConfigCreate, user_token: str
    ) -> WidgetConfig:
        payload = data.model_copy(update={
            "allowed_domains": self._ensure_domains_required(data.allowed_domains),
        })
        config = await self.repo.create(tenant_id, payload)
        return await self._ensure_embed_api_key(config, user_token)

    async def get_config(self, tenant_id: uuid.UUID, widget_id: uuid.UUID) -> WidgetConfig:
        config = await self.repo.get_by_id(widget_id)
        if not config or config.tenant_id != tenant_id:
            raise HTTPException(404, "Конфигурация виджета не найдена")
        return config

    async def get_or_default(self, tenant_id: uuid.UUID) -> WidgetConfig:
        """Backward-compat: returns first widget for tenant or creates default."""
        config = await self.repo.get_by_tenant_id(tenant_id)
        if not config:
            return await self.repo.create(tenant_id, WidgetConfigCreate())
        return config

    async def get_by_embed_key(self, embed_api_key: str) -> WidgetConfig | None:
        return await self.repo.get_by_embed_key(embed_api_key)

    async def get_config_by_tenant_or_id(
        self, tenant_id: uuid.UUID, widget_id: uuid.UUID | None = None
    ) -> WidgetConfig:
        """Для preview-эндпоинтов: если передан widget_id — ищем по нему, иначе get_or_default."""
        if widget_id:
            config = await self.repo.get_by_id(widget_id)
            if config and config.tenant_id == tenant_id:
                return config
        return await self.get_or_default(tenant_id)

    async def update_config(
        self, tenant_id: uuid.UUID, widget_id: uuid.UUID, data: WidgetConfigUpdate, user_token: str
    ) -> WidgetConfig:
        config = await self.repo.get_by_id(widget_id)
        if not config or config.tenant_id != tenant_id:
            raise HTTPException(404, "Конфигурация виджета не найдена")
        payload = data
        if data.allowed_domains is not None:
            payload = data.model_copy(update={
                "allowed_domains": self._ensure_domains_required(data.allowed_domains),
            })

        updated = await self.repo.update(config, payload)
        if payload.allowed_domains is not None or not updated.embed_api_key:
            return await self._ensure_embed_api_key(updated, user_token)
        return updated

    async def ensure_embed_key_for_admin(self, config: WidgetConfig, user_token: str) -> WidgetConfig:
        if not (config.allowed_domains or []):
            return config
        if config.embed_api_key:
            return config
        return await self._ensure_embed_api_key(config, user_token)

    async def delete_config(self, tenant_id: uuid.UUID, widget_id: uuid.UUID) -> None:
        config = await self.repo.get_by_id(widget_id)
        if not config or config.tenant_id != tenant_id:
            raise HTTPException(404, "Конфигурация виджета не найдена")
        await self.repo.delete(config)
