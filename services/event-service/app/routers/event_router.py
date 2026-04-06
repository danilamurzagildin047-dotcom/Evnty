import io
import uuid

from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from PIL import Image
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_db, get_redis
from app.middleware.auth import CurrentUser, get_current_user
from app.schemas.event import (
    ClusterResponse,
    EventCreate,
    EventListResponse,
    EventResponse,
    EventUpdate,
)
from app.services.event_service import EventService
from app.services.storage_service import StorageService

router = APIRouter(tags=["Events"])

MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5 MB
ALLOWED_TYPES = {"image/jpeg", "image/png"}


@router.post("/", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
async def create_event(
    data: EventCreate,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    service = EventService(db, redis)
    event = await service.create_event(user.user_id, data)
    return event


@router.get("/", response_model=EventListResponse)
async def list_events(
    tenant_id: uuid.UUID | None = None,
    category_id: uuid.UUID | None = None,
    city: str | None = None,
    date_from: str | None = None,
    date_to: str | None = None,
    lat: float | None = None,
    lon: float | None = None,
    radius: float | None = None,
    bbox: str | None = None,
    search: str | None = None,
    event_ids: str | None = None,
    sort: str = Query(default="date_asc", pattern=r"^(date_asc|date_desc|distance|price|title_asc|title_desc)$"),
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    service = EventService(db, redis)
    parsed_event_ids: list[uuid.UUID] | None = None
    if event_ids:
        parsed_event_ids = [uuid.UUID(eid.strip()) for eid in event_ids.split(",") if eid.strip()]
    return await service.list_events(
        tenant_id=tenant_id, category_id=category_id, city=city,
        date_from=date_from, date_to=date_to, lat=lat, lon=lon,
        radius=radius, bbox=bbox, search=search, sort=sort,
        page=page, per_page=per_page, event_ids=parsed_event_ids,
    )


@router.get("/my", response_model=EventListResponse)
async def list_my_events(
    category_id: uuid.UUID | None = None,
    city: str | None = None,
    date_from: str | None = None,
    date_to: str | None = None,
    price_from: float | None = None,
    price_to: float | None = None,
    search: str | None = None,
    event_ids: str | None = None,
    sort: str = Query(default="date_asc", pattern=r"^(date_asc|date_desc|distance|price|price_desc|title_asc|title_desc)$"),
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=20, ge=1, le=100),
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    service = EventService(db, redis)
    parsed_event_ids: list[uuid.UUID] | None = None
    if event_ids:
        parsed_event_ids = [uuid.UUID(eid.strip()) for eid in event_ids.split(",") if eid.strip()]
    return await service.list_events(
        tenant_id=user.user_id, category_id=category_id, city=city,
        date_from=date_from, date_to=date_to, price_from=price_from, price_to=price_to,
        search=search, sort=sort, page=page, per_page=per_page,
        event_ids=parsed_event_ids,
    )


@router.get("/clusters", response_model=ClusterResponse)
async def get_clusters(
    tenant_id: uuid.UUID | None = None,
    event_ids: str | None = None,
    bbox: str | None = None,
    zoom: int = Query(default=10, ge=1, le=18),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    service = EventService(db, redis)
    parsed_event_ids: list[uuid.UUID] | None = None
    if event_ids:
        parsed_event_ids = [uuid.UUID(eid.strip()) for eid in event_ids.split(",") if eid.strip()]
    return await service.get_clusters(tenant_id=tenant_id, bbox=bbox, zoom=zoom, event_ids=parsed_event_ids)


@router.get("/{event_id}", response_model=EventResponse)
async def get_event(
    event_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    service = EventService(db, redis)
    return await service.get_event_response(event_id)


@router.put("/{event_id}", response_model=EventResponse)
async def update_event(
    event_id: uuid.UUID,
    data: EventUpdate,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    service = EventService(db, redis)
    return await service.update_event(user.user_id, event_id, data)


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_event(
    event_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    service = EventService(db, redis)
    await service.delete_event(user.user_id, event_id)


@router.post("/{event_id}/image", response_model=EventResponse)
async def upload_image(
    event_id: uuid.UUID,
    file: UploadFile = File(...),
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    if file.content_type not in ALLOWED_TYPES:
        from fastapi import HTTPException
        raise HTTPException(422, "Допустимые форматы: JPEG, PNG")

    content = await file.read()
    if len(content) > MAX_IMAGE_SIZE:
        from fastapi import HTTPException
        raise HTTPException(422, "Максимальный размер файла: 5 МБ")

    # Resize
    img = Image.open(io.BytesIO(content))
    img.thumbnail((1200, 800))
    buf = io.BytesIO()
    fmt = "JPEG" if file.content_type == "image/jpeg" else "PNG"
    img.save(buf, format=fmt)
    buf.seek(0)

    key = f"events/{event_id}/{file.filename}"
    storage = StorageService()
    image_url = await storage.upload_image(key, buf.read(), file.content_type)

    service = EventService(db, redis)
    return await service.update_image(user.user_id, event_id, image_url)
