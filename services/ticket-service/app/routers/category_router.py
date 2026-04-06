import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_db
from app.middleware.auth import CurrentUser, get_current_user
from app.schemas.ticket import (
    TicketCategoryCreate,
    TicketCategoryResponse,
    TicketCategoryUpdate,
)
from app.services.ticket_category_service import TicketCategoryService

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("/", response_model=list[TicketCategoryResponse])
async def list_categories(
    event_id: uuid.UUID = Query(...),
    db: AsyncSession = Depends(get_db),
):
    service = TicketCategoryService(db)
    return await service.list_by_event(event_id)


@router.post(
    "/",
    response_model=TicketCategoryResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_category(
    data: TicketCategoryCreate,
    db: AsyncSession = Depends(get_db),
    _: CurrentUser = Depends(get_current_user),
):
    service = TicketCategoryService(db)
    return await service.create(data)


@router.put("/{category_id}", response_model=TicketCategoryResponse)
async def update_category(
    category_id: uuid.UUID,
    data: TicketCategoryUpdate,
    db: AsyncSession = Depends(get_db),
    _: CurrentUser = Depends(get_current_user),
):
    service = TicketCategoryService(db)
    try:
        return await service.update(category_id, data)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(
    category_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: CurrentUser = Depends(get_current_user),
):
    service = TicketCategoryService(db)
    try:
        await service.delete(category_id)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
