import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import HTMLResponse, RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.dependencies import get_db
from app.middleware.auth import CurrentUser, get_current_user
from app.schemas.ticket import (
    OrderCreate,
    OrderCreateResponse,
    OrderListResponse,
    OrderResponse,
    TicketResponse,
)
from app.services.order_service import OrderService

router = APIRouter(prefix="/orders", tags=["orders"])


@router.post(
    "/",
    response_model=OrderCreateResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_order(
    data: OrderCreate,
    db: AsyncSession = Depends(get_db),
):
    service = OrderService(db)
    try:
        return await service.create_order(data.event_id, data)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))


@router.post("/webhook")
async def yookassa_webhook(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    payload = await request.json()
    service = OrderService(db)
    await service.process_webhook(payload)
    return {"status": "ok"}


@router.get("/{order_id}", response_model=OrderResponse)
async def get_order(
    order_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
):
    service = OrderService(db)
    try:
        return await service.get_order(order_id)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.get("/{order_id}/tickets", response_model=list[TicketResponse])
async def get_order_tickets(
    order_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
):
    service = OrderService(db)
    return await service.get_tickets_by_order(order_id)


@router.get("/", response_model=OrderListResponse)
async def list_orders(
    event_id: uuid.UUID | None = Query(None),
    status_filter: str | None = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    service = OrderService(db)
    return await service.list_orders(
        tenant_id=user.user_id,
        event_id=event_id,
        status=status_filter,
        page=page,
        per_page=per_page,
    )


@router.post("/{order_id}/refund", response_model=OrderResponse)
async def refund_order(
    order_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: CurrentUser = Depends(get_current_user),
):
    service = OrderService(db)
    try:
        return await service.refund_order(order_id)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))


_MOCK_PAY_HTML = """<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Тестовая оплата</title>
  <style>
    body {{ font-family: sans-serif; display: flex; align-items: center;
            justify-content: center; min-height: 100vh; margin: 0;
            background: #f5f5f5; }}
    .card {{ background: #fff; border-radius: 12px; padding: 40px;
             box-shadow: 0 4px 24px rgba(0,0,0,.1); text-align: center;
             max-width: 400px; width: 100%; }}
    h2 {{ margin-top: 0; color: #333; }}
    p {{ color: #666; margin-bottom: 28px; }}
    button {{ background: #5c6bc0; color: #fff; border: none; padding: 14px 32px;
              border-radius: 8px; font-size: 16px; cursor: pointer; width: 100%; }}
    button:hover {{ background: #3f51b5; }}
    .order-id {{ font-size: 12px; color: #aaa; margin-top: 16px; }}
  </style>
</head>
<body>
  <div class="card">
    <h2>&#127981; Тестовая оплата</h2>
    <p>Это страница-заглушка для локального тестирования.<br>
       Нажмите кнопку, чтобы подтвердить оплату.</p>
    <form method="post">
      <button type="submit">Подтвердить оплату</button>
    </form>
    <div class="order-id">Заказ: {order_id}</div>
  </div>
</body>
</html>
"""


@router.get("/{order_id}/mock-pay", response_class=HTMLResponse)
async def mock_pay_page(order_id: uuid.UUID):
    if not settings.yookassa_mock:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    return HTMLResponse(_MOCK_PAY_HTML.format(order_id=order_id))


@router.post("/{order_id}/mock-pay")
async def mock_pay_confirm(
    order_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
):
    if not settings.yookassa_mock:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    service = OrderService(db)
    fake_payload = {
        "event": "payment.succeeded",
        "object": {
            "id": f"mock_{order_id}",
            "status": "succeeded",
            "metadata": {"order_id": str(order_id)},
        },
    }
    await service.process_webhook(fake_payload)
    return_url = settings.yookassa_return_url.format(order_id=order_id)
    return RedirectResponse(url=return_url, status_code=303)

