import uuid
from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.order import Order, OrderStatus
from app.schemas.ticket import OrderCreate


class OrderRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(
        self,
        tenant_id: uuid.UUID,
        data: OrderCreate,
        total_amount: float,
    ) -> Order:
        items_data = [
            {"category_id": str(item.ticket_category_id), "quantity": item.quantity}
            for item in data.items
        ]
        order = Order(
            event_id=data.event_id,
            tenant_id=tenant_id,
            customer_email=data.customer_email,
            customer_name=data.customer_name,
            customer_phone=data.customer_phone,
            total_amount=total_amount,
            status=OrderStatus.PENDING,
            items_data=items_data,
        )
        self.db.add(order)
        await self.db.commit()
        await self.db.refresh(order)
        return order

    async def get_by_id(self, order_id: uuid.UUID) -> Order | None:
        result = await self.db.execute(
            select(Order).where(Order.id == order_id)
        )
        return result.scalar_one_or_none()

    async def update_status(
        self, order: Order, status: OrderStatus, payment_id: str | None = None
    ) -> Order:
        order.status = status
        order.updated_at = datetime.utcnow()
        if payment_id:
            order.payment_id = payment_id
        await self.db.commit()
        await self.db.refresh(order)
        return order

    async def list_by_tenant(
        self,
        tenant_id: uuid.UUID,
        event_id: uuid.UUID | None = None,
        status: str | None = None,
        page: int = 1,
        per_page: int = 20,
    ) -> tuple[list[Order], int]:
        query = select(Order).where(Order.tenant_id == tenant_id)
        count_query = select(func.count(Order.id)).where(Order.tenant_id == tenant_id)

        if event_id:
            query = query.where(Order.event_id == event_id)
            count_query = count_query.where(Order.event_id == event_id)
        if status:
            query = query.where(Order.status == status)
            count_query = count_query.where(Order.status == status)

        query = query.order_by(Order.created_at.desc())
        query = query.offset((page - 1) * per_page).limit(per_page)

        result = await self.db.execute(query)
        count_result = await self.db.execute(count_query)

        return list(result.scalars().all()), count_result.scalar() or 0

    async def find_expired_pending(self, timeout_minutes: int = 10) -> list[Order]:
        cutoff = datetime.utcnow() - timedelta(minutes=timeout_minutes)
        result = await self.db.execute(
            select(Order).where(
                Order.status == OrderStatus.PENDING,
                Order.created_at < cutoff,
            )
        )
        return list(result.scalars().all())
