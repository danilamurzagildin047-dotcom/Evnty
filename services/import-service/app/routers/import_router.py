import io
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_db
from app.middleware.auth import CurrentUser, get_current_user
from app.schemas.import_schema import (
    ImportHistoryDetailResponse,
    ImportHistoryListResponse,
    ImportHistoryResponse,
    ImportResult,
)
from app.services.import_service import ImportService

router = APIRouter()

CSV_TEMPLATE = (
    "title,description,category,address,city,venue_name,latitude,longitude,"
    "start_date,end_date\n"
    '"Танцы на крыше","Открытый урок","Танцы","ул. Арбат 1","Москва","Летний сад",'
    "55.7520,37.5870,2026-06-01T20:00:00,\n"
)


@router.post("/csv", response_model=ImportResult, status_code=status.HTTP_201_CREATED)
async def import_csv(
    file: UploadFile,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Допускается только CSV формат",
        )

    raw_data = await file.read()
    if not raw_data.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Файл пустой",
        )

    service = ImportService(db)
    return await service.process_csv(
        user_id=user.user_id,
        email=user.email,
        tenant_id=user.user_id,
        token=user.token,
        filename=file.filename,
        raw_data=raw_data,
    )


@router.get("/template")
async def download_template():
    return StreamingResponse(
        io.BytesIO(CSV_TEMPLATE.encode("utf-8-sig")),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=import_template.csv"},
    )


@router.get("/history", response_model=ImportHistoryListResponse)
async def get_history(
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=20, ge=1, le=100),
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = ImportService(db)
    items, total = await service.get_history(uuid.UUID(user.user_id), page, per_page)
    return ImportHistoryListResponse(
        items=[ImportHistoryResponse.model_validate(item) for item in items],
        total=total,
    )


@router.get("/history/{record_id}", response_model=ImportHistoryDetailResponse)
async def get_history_detail(
    record_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = ImportService(db)
    record = await service.get_history_detail(record_id)
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Запись не найдена")
    return ImportHistoryDetailResponse.model_validate(record)
