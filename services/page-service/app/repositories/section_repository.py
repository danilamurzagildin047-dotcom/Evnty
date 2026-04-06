import uuid

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.section import Section
from app.schemas.page import SectionCreate, SectionUpdate


class SectionRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, page_id: uuid.UUID, data: SectionCreate) -> Section:
        section = Section(
            page_id=page_id,
            type=data.type,
            order=data.order,
            enabled=data.enabled,
            data=data.data or {},
        )
        self.db.add(section)
        await self.db.commit()
        await self.db.refresh(section)
        return section

    async def get_by_id(self, section_id: uuid.UUID) -> Section | None:
        result = await self.db.execute(
            select(Section).where(Section.id == section_id)
        )
        return result.scalar_one_or_none()

    async def get_by_page(self, page_id: uuid.UUID) -> list[Section]:
        result = await self.db.execute(
            select(Section)
            .where(Section.page_id == page_id)
            .order_by(Section.order)
        )
        return list(result.scalars().all())

    async def update(self, section: Section, data: SectionUpdate) -> Section:
        update_data = data.model_dump(exclude_unset=True)
        for key, value in update_data.items():
            setattr(section, key, value)
        await self.db.commit()
        await self.db.refresh(section)
        return section

    async def delete(self, section: Section) -> None:
        await self.db.delete(section)
        await self.db.commit()

    async def reorder(self, page_id: uuid.UUID, ids: list[uuid.UUID]) -> None:
        for idx, section_id in enumerate(ids):
            await self.db.execute(
                update(Section)
                .where(Section.id == section_id, Section.page_id == page_id)
                .values(order=idx)
            )
        await self.db.commit()
