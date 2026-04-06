import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.ticket_category import TicketCategory
from app.schemas.ticket import TicketCategoryCreate, TicketCategoryUpdate


class TicketCategoryRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, data: TicketCategoryCreate) -> TicketCategory:
        category = TicketCategory(**data.model_dump())
        self.db.add(category)
        await self.db.commit()
        await self.db.refresh(category)
        return category

    async def get_by_id(self, category_id: uuid.UUID) -> TicketCategory | None:
        result = await self.db.execute(
            select(TicketCategory).where(TicketCategory.id == category_id)
        )
        return result.scalar_one_or_none()

    async def list_by_event(self, event_id: uuid.UUID) -> list[TicketCategory]:
        result = await self.db.execute(
            select(TicketCategory)
            .where(TicketCategory.event_id == event_id)
            .order_by(TicketCategory.price)
        )
        return list(result.scalars().all())

    async def update(
        self, category: TicketCategory, data: TicketCategoryUpdate
    ) -> TicketCategory:
        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(category, field, value)
        await self.db.commit()
        await self.db.refresh(category)
        return category

    async def delete(self, category: TicketCategory) -> None:
        await self.db.delete(category)
        await self.db.commit()

    async def increment_sold(self, category_id: uuid.UUID, quantity: int) -> None:
        category = await self.get_by_id(category_id)
        if category:
            category.sold_count += quantity
            await self.db.commit()

    async def decrement_sold(self, category_id: uuid.UUID, quantity: int) -> None:
        category = await self.get_by_id(category_id)
        if category:
            category.sold_count = max(0, category.sold_count - quantity)
            await self.db.commit()
