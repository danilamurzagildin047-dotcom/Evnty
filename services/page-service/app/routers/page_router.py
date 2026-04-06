import uuid

from fastapi import APIRouter, Depends, File, UploadFile, HTTPException, status
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_db, get_redis
from app.middleware.auth import get_current_user, CurrentUser
from app.schemas.page import (
    SiteCreate,
    SiteListItem,
    PageUpdate,
    PageResponse,
    SectionCreate,
    SectionUpdate,
    SectionResponse,
    SectionReorder,
    PublishToggle,
    PagePublicResponse,
    TemplateResponse,
    SiteStatsResponse,
    SitesSummaryStats,
)
from app.services.page_service import PageService
from app.services.storage_service import StorageService

router = APIRouter()


def _get_service(
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
) -> PageService:
    return PageService(db, redis)


# ─── Мульти-сайт CRUD ─────────────────────────────────────────

@router.get("/config/", response_model=list[SiteListItem])
async def list_sites(
    user: CurrentUser = Depends(get_current_user),
    service: PageService = Depends(_get_service),
):
    return await service.list_sites(user.user_id)


@router.post("/config/", response_model=PageResponse, status_code=status.HTTP_201_CREATED)
async def create_site(
    data: SiteCreate,
    user: CurrentUser = Depends(get_current_user),
    service: PageService = Depends(_get_service),
):
    return await service.create_site(user.user_id, data)


@router.get("/config/{page_id}", response_model=PageResponse)
async def get_site(
    page_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    service: PageService = Depends(_get_service),
):
    return await service.get_site(user.user_id, page_id)


@router.put("/config/{page_id}", response_model=PageResponse)
async def update_site(
    page_id: uuid.UUID,
    data: PageUpdate,
    user: CurrentUser = Depends(get_current_user),
    service: PageService = Depends(_get_service),
):
    return await service.update_site(user.user_id, page_id, data)


@router.delete("/config/{page_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_site(
    page_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    service: PageService = Depends(_get_service),
):
    await service.delete_site(user.user_id, page_id)


@router.get("/config/stats/summary", response_model=SitesSummaryStats)
async def get_summary_stats(
    user: CurrentUser = Depends(get_current_user),
    service: PageService = Depends(_get_service),
):
    return await service.get_summary_stats(user.user_id)


@router.get("/config/{page_id}/stats", response_model=SiteStatsResponse)
async def get_site_stats(
    page_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    service: PageService = Depends(_get_service),
):
    return await service.get_stats(user.user_id, page_id)


# ─── Секции сайта ─────────────────────────────────────────────

@router.post("/config/{page_id}/sections", response_model=SectionResponse, status_code=status.HTTP_201_CREATED)
async def add_section(
    page_id: uuid.UUID,
    data: SectionCreate,
    user: CurrentUser = Depends(get_current_user),
    service: PageService = Depends(_get_service),
):
    return await service.add_section(user.user_id, page_id, data)


@router.put("/config/{page_id}/sections/reorder", response_model=list[SectionResponse])
async def reorder_sections(
    page_id: uuid.UUID,
    data: SectionReorder,
    user: CurrentUser = Depends(get_current_user),
    service: PageService = Depends(_get_service),
):
    return await service.reorder_sections(user.user_id, page_id, data.ids)


@router.put("/config/{page_id}/sections/{section_id}", response_model=SectionResponse)
async def update_section(
    page_id: uuid.UUID,
    section_id: uuid.UUID,
    data: SectionUpdate,
    user: CurrentUser = Depends(get_current_user),
    service: PageService = Depends(_get_service),
):
    return await service.update_section(user.user_id, page_id, section_id, data)


@router.delete("/config/{page_id}/sections/{section_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_section(
    page_id: uuid.UUID,
    section_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    service: PageService = Depends(_get_service),
):
    await service.delete_section(user.user_id, page_id, section_id)


@router.post("/config/{page_id}/publish", response_model=PageResponse)
async def toggle_publish(
    page_id: uuid.UUID,
    data: PublishToggle,
    user: CurrentUser = Depends(get_current_user),
    service: PageService = Depends(_get_service),
):
    return await service.toggle_publish(user.user_id, page_id, data.is_published)


@router.get("/config/{page_id}/preview", response_model=PagePublicResponse)
async def preview_site(
    page_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    service: PageService = Depends(_get_service),
):
    return await service.get_site(user.user_id, page_id)


# ─── Public endpoints ──────────────────────────────────────────

@router.get("/by-subdomain/{subdomain}", response_model=PagePublicResponse)
async def get_by_subdomain(
    subdomain: str,
    service: PageService = Depends(_get_service),
):
    return await service.get_by_subdomain(subdomain)


@router.get("/templates", response_model=list[TemplateResponse])
async def get_templates():
    return PageService.get_templates()


# ─── Media upload ──────────────────────────────────────────────

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"}
ALLOWED_VIDEO_TYPES = {"video/mp4", "video/webm", "video/ogg"}
MAX_IMAGE_SIZE = 10 * 1024 * 1024   # 10 MB
MAX_VIDEO_SIZE = 100 * 1024 * 1024  # 100 MB


@router.post("/config/{page_id}/media", status_code=status.HTTP_200_OK)
async def upload_media(
    page_id: uuid.UUID,
    file: UploadFile = File(...),
    user: CurrentUser = Depends(get_current_user),
    service: PageService = Depends(_get_service),
):
    # Verify the site belongs to the user
    await service.get_site(user.user_id, page_id)

    content_type = file.content_type or ""
    is_image = content_type in ALLOWED_IMAGE_TYPES
    is_video = content_type in ALLOWED_VIDEO_TYPES

    if not is_image and not is_video:
        raise HTTPException(422, "Допустимые форматы: JPEG, PNG, WebP, GIF, SVG, MP4, WebM, OGG")

    data = await file.read()
    max_size = MAX_IMAGE_SIZE if is_image else MAX_VIDEO_SIZE
    if len(data) > max_size:
        limit_mb = max_size // (1024 * 1024)
        raise HTTPException(422, f"Максимальный размер файла: {limit_mb} МБ")

    key = f"pages/{page_id}/{file.filename}"
    storage = StorageService()
    await storage.ensure_bucket()
    url = await storage.upload_media(key, data, content_type)
    return {"url": url}
