import uuid

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.api_key import APIKey


class APIKeyRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create(self, **kwargs) -> APIKey:
        api_key = APIKey(**kwargs)
        self.session.add(api_key)
        await self.session.flush()
        return api_key

    async def get_by_key_hash(self, key_hash: str) -> APIKey | None:
        result = await self.session.execute(
            select(APIKey).where(
                APIKey.key_hash == key_hash,
                APIKey.is_active.is_(True),
            )
        )
        return result.scalar_one_or_none()

    async def list_by_tenant(self, tenant_id: uuid.UUID) -> list[APIKey]:
        result = await self.session.execute(
            select(APIKey).where(APIKey.tenant_id == tenant_id)
        )
        return list(result.scalars().all())

    async def deactivate(self, key_id: uuid.UUID) -> None:
        await self.session.execute(
            update(APIKey).where(APIKey.id == key_id).values(is_active=False)
        )
        await self.session.flush()

    async def update_domains(self, key_id: uuid.UUID, allowed_domains: list[str]) -> APIKey | None:
        await self.session.execute(
            update(APIKey).where(APIKey.id == key_id).values(allowed_domains=allowed_domains)
        )
        await self.session.flush()
        result = await self.session.execute(select(APIKey).where(APIKey.id == key_id))
        return result.scalar_one_or_none()
