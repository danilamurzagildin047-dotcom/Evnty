import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.import_history import ImportHistory, ImportStatus


class ImportHistoryRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(
        self,
        tenant_id: uuid.UUID,
        user_id: uuid.UUID,
        filename: str,
        file_url: str | None = None,
    ) -> ImportHistory:
        record = ImportHistory(
            tenant_id=tenant_id,
            user_id=user_id,
            filename=filename,
            file_url=file_url,
        )
        self.db.add(record)
        await self.db.commit()
        await self.db.refresh(record)
        return record

    async def update_result(
        self,
        record_id: uuid.UUID,
        total: int,
        success: int,
        errors_count: int,
        status: ImportStatus,
        error_details: list | None = None,
        created_event_ids: list | None = None,
    ) -> ImportHistory | None:
        result = await self.db.execute(
            select(ImportHistory).where(ImportHistory.id == record_id)
        )
        record = result.scalar_one_or_none()
        if not record:
            return None
        record.total = total
        record.success = success
        record.errors_count = errors_count
        record.status = status
        record.error_details = error_details
        record.created_event_ids = created_event_ids
        await self.db.commit()
        await self.db.refresh(record)
        return record

    async def get_by_id(self, record_id: uuid.UUID) -> ImportHistory | None:
        result = await self.db.execute(
            select(ImportHistory).where(ImportHistory.id == record_id)
        )
        return result.scalar_one_or_none()

    async def list_by_tenant(
        self,
        tenant_id: uuid.UUID,
        page: int = 1,
        per_page: int = 20,
    ) -> tuple[list[ImportHistory], int]:
        query = (
            select(ImportHistory)
            .where(ImportHistory.tenant_id == tenant_id)
            .order_by(ImportHistory.created_at.desc())
        )
        count_query = (
            select(func.count())
            .select_from(ImportHistory)
            .where(ImportHistory.tenant_id == tenant_id)
        )
        total_result = await self.db.execute(count_query)
        total = total_result.scalar() or 0

        result = await self.db.execute(
            query.offset((page - 1) * per_page).limit(per_page)
        )
        return list(result.scalars().all()), total
