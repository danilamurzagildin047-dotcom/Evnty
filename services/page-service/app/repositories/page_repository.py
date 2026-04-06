import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.visitka_page import SitePage
from app.schemas.page import PageUpdate, SiteCreate


class PageRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, tenant_id: uuid.UUID, data: SiteCreate | None = None) -> SitePage:
        kwargs: dict = {"tenant_id": tenant_id}
        if data:
            kwargs["name"] = data.name
            if data.slug:
                kwargs["slug"] = data.slug
            kwargs["theme"] = data.theme
            kwargs["primary_color"] = data.primary_color
            kwargs["font_family"] = data.font_family
        page = SitePage(**kwargs)
        self.db.add(page)
        await self.db.commit()
        await self.db.refresh(page, attribute_names=["sections"])
        return page

    async def list_by_tenant(self, tenant_id: uuid.UUID) -> list[SitePage]:
        result = await self.db.execute(
            select(SitePage)
            .where(SitePage.tenant_id == tenant_id)
            .order_by(SitePage.created_at.desc())
        )
        return list(result.scalars().all())

    async def get_by_id(self, page_id: uuid.UUID) -> SitePage | None:
        result = await self.db.execute(
            select(SitePage)
            .options(selectinload(SitePage.sections))
            .where(SitePage.id == page_id)
        )
        return result.scalar_one_or_none()

    async def get_by_tenant(self, tenant_id: uuid.UUID) -> SitePage | None:
        result = await self.db.execute(
            select(SitePage)
            .options(selectinload(SitePage.sections))
            .where(SitePage.tenant_id == tenant_id)
        )
        return result.scalar_one_or_none()

    async def get_by_slug(self, slug: str) -> SitePage | None:
        result = await self.db.execute(
            select(SitePage)
            .options(selectinload(SitePage.sections))
            .where(SitePage.slug == slug)
        )
        return result.scalar_one_or_none()

    async def update(self, page: SitePage, data: PageUpdate) -> SitePage:
        update_data = data.model_dump(exclude_unset=True)
        for key, value in update_data.items():
            setattr(page, key, value)
        await self.db.commit()
        await self.db.refresh(page, attribute_names=["sections"])
        return page

    async def delete(self, page: SitePage) -> None:
        await self.db.delete(page)
        await self.db.commit()

    async def set_published(self, page: SitePage, is_published: bool) -> SitePage:
        page.is_published = is_published
        await self.db.commit()
        await self.db.refresh(page, attribute_names=["sections"])
        return page
