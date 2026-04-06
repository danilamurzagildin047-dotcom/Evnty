import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_db
from app.middleware.auth import CurrentUser, get_current_user
from app.schemas.widget import (
    WidgetConfigCreate,
    WidgetConfigResponse,
    WidgetConfigUpdate,
    WidgetListItem,
)
from app.services.widget_service import WidgetService

router = APIRouter(prefix="/config", tags=["Widget Config (Admin)"])


@router.get("/", response_model=list[WidgetListItem])
async def list_widgets(
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = WidgetService(db)
    return await service.list_widgets(user.user_id)


@router.post("/", response_model=WidgetConfigResponse, status_code=201)
async def create_config(
    data: WidgetConfigCreate,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = WidgetService(db)
    config = await service.create_config(user.user_id, data, user.token)
    return config


@router.get("/{widget_id}", response_model=WidgetConfigResponse)
async def get_config(
    widget_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = WidgetService(db)
    config = await service.get_config(user.user_id, widget_id)
    config = await service.ensure_embed_key_for_admin(config, user.token)
    return config


@router.put("/{widget_id}", response_model=WidgetConfigResponse)
async def update_config(
    widget_id: uuid.UUID,
    data: WidgetConfigUpdate,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = WidgetService(db)
    config = await service.update_config(user.user_id, widget_id, data, user.token)
    return config


@router.delete("/{widget_id}", status_code=204)
async def delete_config(
    widget_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = WidgetService(db)
    await service.delete_config(user.user_id, widget_id)
