import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ImportError(BaseModel):
    row: int
    column: str
    message: str


class ImportResult(BaseModel):
    total: int
    success: int
    errors: list[ImportError]
    created_event_ids: list[uuid.UUID]


class ImportHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    tenant_id: uuid.UUID
    filename: str
    total: int
    success: int
    errors_count: int
    status: str
    created_at: datetime


class ImportHistoryDetailResponse(ImportHistoryResponse):
    error_details: list[ImportError] | None = None
    created_event_ids: list[uuid.UUID] | None = None
    file_url: str | None = None


class ImportHistoryListResponse(BaseModel):
    items: list[ImportHistoryResponse]
    total: int
