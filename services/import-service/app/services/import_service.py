import logging
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.import_history import ImportHistory, ImportStatus
from app.repositories.import_history_repository import ImportHistoryRepository
from app.schemas.import_schema import ImportError, ImportResult
from app.services.csv_parser import parse_csv, validate_rows
from app.services.event_client import EventClient
from app.services.storage_service import StorageService

logger = logging.getLogger(__name__)


class ImportService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = ImportHistoryRepository(db)
        self.storage = StorageService()

    async def process_csv(
        self,
        user_id: str,
        email: str,
        tenant_id: uuid.UUID,
        token: str,
        filename: str,
        raw_data: bytes,
    ) -> ImportResult:
        file_key = f"imports/{tenant_id}/{uuid.uuid4()}/{filename}"
        file_url = await self.storage.upload_csv(file_key, raw_data)

        record = await self.repo.create(
            tenant_id=tenant_id,
            user_id=uuid.UUID(user_id),
            filename=filename,
            file_url=file_url,
        )

        rows, parse_errors = parse_csv(raw_data)

        if not rows and not parse_errors:
            parse_errors.append(ImportError(row=0, column="", message="Файл не содержит данных"))

        valid_rows, validation_errors = validate_rows(rows)
        all_errors = parse_errors + validation_errors

        created_ids: list[uuid.UUID] = []
        for parsed_row in valid_rows:
            event_data = self._build_event_data(parsed_row)
            event_id = await EventClient.create_event(token, event_data)
            if event_id:
                created_ids.append(event_id)
            else:
                all_errors.append(
                    ImportError(
                        row=0,
                        column="title",
                        message=f"Не удалось создать событие: {parsed_row.get('title', '')}",
                    )
                )

        total = len(rows)
        success = len(created_ids)
        errors_count = len(all_errors)
        status = ImportStatus.COMPLETED if success > 0 or errors_count == 0 else ImportStatus.FAILED

        error_dicts = [e.model_dump() for e in all_errors] if all_errors else None
        event_id_strs = [str(eid) for eid in created_ids] if created_ids else None

        await self.repo.update_result(
            record_id=record.id,
            total=total,
            success=success,
            errors_count=errors_count,
            status=status,
            error_details=error_dicts,
            created_event_ids=event_id_strs,
        )

        return ImportResult(
            total=total,
            success=success,
            errors=all_errors,
            created_event_ids=created_ids,
        )

    async def get_history(
        self, tenant_id: uuid.UUID, page: int = 1, per_page: int = 20
    ) -> tuple[list[ImportHistory], int]:
        return await self.repo.list_by_tenant(tenant_id, page, per_page)

    async def get_history_detail(
        self, record_id: uuid.UUID
    ) -> ImportHistory | None:
        return await self.repo.get_by_id(record_id)

    @staticmethod
    def _build_event_data(parsed_row: dict) -> dict:
        data: dict = {
            "title": parsed_row["title"],
            "start_date": parsed_row["start_date"],
            "is_published": False,
        }
        for field in ("description", "address", "city", "venue_name", "latitude", "longitude",
                       "end_date"):
            if field in parsed_row and parsed_row[field] is not None:
                data[field] = parsed_row[field]
        return data
