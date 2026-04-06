import uuid
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.widget_config import WidgetConfig
from app.schemas.widget import WidgetConfigCreate, WidgetConfigUpdate


class WidgetConfigRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, tenant_id: uuid.UUID, data: WidgetConfigCreate) -> WidgetConfig:
        config = WidgetConfig(
            tenant_id=tenant_id,
            **data.model_dump(),
        )
        self.db.add(config)
        await self.db.commit()
        await self.db.refresh(config)
        return config

    async def list_by_tenant_id(self, tenant_id: uuid.UUID) -> list[WidgetConfig]:
        result = await self.db.execute(
            select(WidgetConfig)
            .where(WidgetConfig.tenant_id == tenant_id)
            .order_by(WidgetConfig.created_at.desc())
        )
        return list(result.scalars().all())

    async def get_by_tenant_id(self, tenant_id: uuid.UUID) -> WidgetConfig | None:
        result = await self.db.execute(
            select(WidgetConfig).where(WidgetConfig.tenant_id == tenant_id)
        )
        return result.scalar_one_or_none()

    async def get_by_id(self, config_id: uuid.UUID) -> WidgetConfig | None:
        result = await self.db.execute(
            select(WidgetConfig).where(WidgetConfig.id == config_id)
        )
        return result.scalar_one_or_none()

    async def get_by_embed_key(self, embed_api_key: str) -> WidgetConfig | None:
        result = await self.db.execute(
            select(WidgetConfig).where(WidgetConfig.embed_api_key == embed_api_key)
        )
        return result.scalar_one_or_none()

    async def update(
        self, config: WidgetConfig, data: WidgetConfigUpdate
    ) -> WidgetConfig:
        update_data = data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(config, field, value)
        config.updated_at = datetime.utcnow()
        await self.db.commit()
        await self.db.refresh(config)
        return config

    async def delete(self, config: WidgetConfig) -> None:
        await self.db.delete(config)
        await self.db.commit()
