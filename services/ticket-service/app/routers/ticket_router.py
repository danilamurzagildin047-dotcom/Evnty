import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_db
from app.middleware.auth import CurrentUser, get_current_user
from app.repositories.ticket_repository import TicketRepository
from app.schemas.ticket import TicketDashboardStats, TicketResponse, TicketStats, TicketTableListResponse, TicketVerifyResponse
from app.services.order_service import OrderService

router = APIRouter(prefix="/tickets", tags=["tickets"])


@router.get("/summary", response_model=TicketDashboardStats)
async def get_dashboard_summary(
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    service = OrderService(db)
    return await service.get_dashboard_stats(tenant_id=user.user_id)


@router.get("/", response_model=TicketTableListResponse)
async def list_tickets(
    event_id: uuid.UUID | None = Query(None),
    page: int = Query(1, ge=1),
    per_page: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    service = OrderService(db)
    if event_id is not None:
        return await service.list_tickets_for_event(
            tenant_id=user.user_id,
            event_id=event_id,
            page=page,
            per_page=per_page,
        )
    return await service.list_tickets_for_dashboard(
        tenant_id=user.user_id,
        page=page,
        per_page=per_page,
    )


@router.post("/verify/{qr_data}", response_model=TicketVerifyResponse)
async def verify_ticket(
    qr_data: str,
    db: AsyncSession = Depends(get_db),
    _: CurrentUser = Depends(get_current_user),
):
    service = OrderService(db)
    return await service.verify_ticket(qr_data)


@router.get("/stats", response_model=TicketStats)
async def get_stats(
    event_id: uuid.UUID = Query(...),
    db: AsyncSession = Depends(get_db),
    _: CurrentUser = Depends(get_current_user),
):
    service = OrderService(db)
    return await service.get_stats(event_id)


@router.patch("/{ticket_id}/deactivate", response_model=TicketResponse)
async def deactivate_ticket(
    ticket_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: CurrentUser = Depends(get_current_user),
):
    repo = TicketRepository(db)
    ticket = await repo.get_by_id(ticket_id)
    if not ticket:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Билет не найден")
    if ticket.deactivation_reason in ("used", "refunded"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нельзя деактивировать: билет уже использован или возвращён",
        )
    if ticket.is_used:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Билет уже деактивирован")
    ticket = await repo.mark_used(ticket, reason="deactivated")
    return ticket


@router.patch("/{ticket_id}/reactivate", response_model=TicketResponse)
async def reactivate_ticket(
    ticket_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: CurrentUser = Depends(get_current_user),
):
    repo = TicketRepository(db)
    ticket = await repo.get_by_id(ticket_id)
    if not ticket:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Билет не найден")
    if ticket.deactivation_reason != "deactivated":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Активировать можно только вручную деактивированные билеты",
        )
    ticket = await repo.reactivate(ticket)
    return ticket


@router.post("/{ticket_id}/refund", response_model=TicketResponse)
async def refund_ticket(
    ticket_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: CurrentUser = Depends(get_current_user),
):
    service = OrderService(db)
    try:
        return await service.refund_ticket(ticket_id)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
