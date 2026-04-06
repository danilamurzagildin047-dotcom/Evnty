import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.ticket_category_repository import TicketCategoryRepository
from app.schemas.ticket import (
    TicketCategoryCreate,
    TicketCategoryResponse,
    TicketCategoryUpdate,
)


class TicketCategoryService:
    def __init__(self, db: AsyncSession):
        self.repo = TicketCategoryRepository(db)

    async def create(self, data: TicketCategoryCreate) -> TicketCategoryResponse:
        category = await self.repo.create(data)
        return TicketCategoryResponse.model_validate(category)

    async def get_by_id(self, category_id: uuid.UUID) -> TicketCategoryResponse:
        category = await self.repo.get_by_id(category_id)
        if not category:
            raise ValueError("Категория билетов не найдена")
        return TicketCategoryResponse.model_validate(category)

    async def list_by_event(self, event_id: uuid.UUID) -> list[TicketCategoryResponse]:
        categories = await self.repo.list_by_event(event_id)
        return [TicketCategoryResponse.model_validate(c) for c in categories]

    async def update(
        self, category_id: uuid.UUID, data: TicketCategoryUpdate
    ) -> TicketCategoryResponse:
        category = await self.repo.get_by_id(category_id)
        if not category:
            raise ValueError("Категория билетов не найдена")
        updated = await self.repo.update(category, data)
        return TicketCategoryResponse.model_validate(updated)

    async def delete(self, category_id: uuid.UUID) -> None:
        category = await self.repo.get_by_id(category_id)
        if not category:
            raise ValueError("Категория билетов не найдена")
        await self.repo.delete(category)
