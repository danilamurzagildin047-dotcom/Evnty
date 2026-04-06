import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.ticket import Ticket


class TicketRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, ticket: Ticket) -> Ticket:
        self.db.add(ticket)
        await self.db.commit()
        await self.db.refresh(ticket)
        return ticket

    async def create_bulk(self, tickets: list[Ticket]) -> list[Ticket]:
        self.db.add_all(tickets)
        await self.db.commit()
        for t in tickets:
            await self.db.refresh(t)
        return tickets

    async def get_by_qr_data(self, qr_data: str) -> Ticket | None:
        result = await self.db.execute(
            select(Ticket).where(Ticket.qr_data == qr_data)
        )
        return result.scalar_one_or_none()

    async def get_by_id(self, ticket_id: uuid.UUID) -> Ticket | None:
        result = await self.db.execute(
            select(Ticket).where(Ticket.id == ticket_id)
        )
        return result.scalar_one_or_none()

    async def list_by_order(self, order_id: uuid.UUID) -> list[Ticket]:
        result = await self.db.execute(
            select(Ticket).where(Ticket.order_id == order_id)
        )
        return list(result.scalars().all())

    async def list_by_event(
        self,
        event_id: uuid.UUID,
        tenant_id: uuid.UUID,
        page: int = 1,
        per_page: int = 50,
    ) -> tuple[list[tuple], int]:
        from app.models.order import Order as OrderModel

        base = [
            OrderModel.event_id == event_id,
            OrderModel.tenant_id == tenant_id,
            OrderModel.status.in_(["paid", "refunded"]),
        ]
        stmt = (
            select(Ticket, OrderModel)
            .join(OrderModel, Ticket.order_id == OrderModel.id)
            .where(*base)
            .order_by(Ticket.created_at.desc())
            .offset((page - 1) * per_page)
            .limit(per_page)
        )
        count_stmt = (
            select(func.count())
            .select_from(Ticket)
            .join(OrderModel, Ticket.order_id == OrderModel.id)
            .where(*base)
        )
        result = await self.db.execute(stmt)
        count_result = await self.db.execute(count_stmt)
        return list(result.all()), count_result.scalar_one()

    async def mark_used(self, ticket: Ticket, reason: str = "used") -> Ticket:
        from datetime import datetime

        ticket.is_used = True
        ticket.used_at = datetime.utcnow()
        ticket.deactivation_reason = reason
        await self.db.commit()
        await self.db.refresh(ticket)
        return ticket

    async def reactivate(self, ticket: Ticket) -> Ticket:
        ticket.is_used = False
        ticket.used_at = None
        ticket.deactivation_reason = None
        await self.db.commit()
        await self.db.refresh(ticket)
        return ticket

    async def mark_refunded_by_order(self, order_id: uuid.UUID) -> None:
        """Mark all tickets of an order as refunded."""
        from datetime import datetime

        tickets = await self.list_by_order(order_id)
        now = datetime.utcnow()
        for ticket in tickets:
            ticket.is_used = True
            ticket.used_at = now
            ticket.deactivation_reason = "refunded"
        await self.db.commit()

    async def mark_refunded(self, ticket: Ticket) -> Ticket:
        """Mark a single ticket as refunded."""
        from datetime import datetime

        ticket.is_used = True
        ticket.used_at = datetime.utcnow()
        ticket.deactivation_reason = "refunded"
        await self.db.commit()
        await self.db.refresh(ticket)
        return ticket

    async def count_non_refunded_in_order(self, order_id: uuid.UUID) -> int:
        """Count tickets in order that are not yet refunded (NULL or non-'refunded' reason)."""
        from sqlalchemy import func, or_, select
        from app.models.ticket import Ticket

        result = await self.db.execute(
            select(func.count(Ticket.id)).where(
                Ticket.order_id == order_id,
                or_(
                    Ticket.deactivation_reason.is_(None),
                    Ticket.deactivation_reason != "refunded",
                ),
            )
        )
        return result.scalar_one()

    async def sum_refunded_amount_in_order(self, order_id: uuid.UUID) -> float:
        """Return already refunded amount for an order (stored on the Order record)."""
        from app.models.order import Order as OrderModel

        result = await self.db.execute(
            select(OrderModel.refunded_amount).where(OrderModel.id == order_id)
        )
        value = result.scalar_one_or_none()
        return float(value) if value is not None else 0.0

    async def list_by_tenant(
        self,
        tenant_id: uuid.UUID,
        page: int = 1,
        per_page: int = 20,
    ) -> tuple[list[tuple], int]:
        """List all tickets for a tenant across all events (for dashboard)."""
        from sqlalchemy import or_
        from app.models.order import Order as OrderModel

        base = [
            OrderModel.tenant_id == tenant_id,
            OrderModel.status.in_(["paid", "refunded"]),
        ]
        stmt = (
            select(Ticket, OrderModel)
            .join(OrderModel, Ticket.order_id == OrderModel.id)
            .where(*base)
            .order_by(Ticket.created_at.desc())
            .offset((page - 1) * per_page)
            .limit(per_page)
        )
        count_stmt = (
            select(func.count())
            .select_from(Ticket)
            .join(OrderModel, Ticket.order_id == OrderModel.id)
            .where(*base)
        )
        result = await self.db.execute(stmt)
        count_result = await self.db.execute(count_stmt)
        return list(result.all()), count_result.scalar_one()

    async def get_tenant_stats(self, tenant_id: uuid.UUID) -> tuple[int, int, float]:
        """Return (total_tickets, refunded_tickets, net_revenue) for a tenant.

        net_revenue = sum of category.price for tickets where deactivation_reason is not 'refunded'.
        """
        from sqlalchemy import case, or_
        from app.models.order import Order as OrderModel
        from app.models.ticket_category import TicketCategory

        stmt = (
            select(
                func.count(Ticket.id).label("total"),
                func.count(
                    case((Ticket.deactivation_reason == "refunded", 1), else_=None)
                ).label("refunded_count"),
                func.coalesce(
                    func.sum(
                        case(
                            (
                                or_(
                                    Ticket.deactivation_reason.is_(None),
                                    Ticket.deactivation_reason != "refunded",
                                ),
                                TicketCategory.price,
                            ),
                            else_=0,
                        )
                    ),
                    0,
                ).label("revenue"),
            )
            .join(OrderModel, Ticket.order_id == OrderModel.id)
            .join(TicketCategory, Ticket.ticket_category_id == TicketCategory.id)
            .where(
                OrderModel.tenant_id == tenant_id,
                OrderModel.status.in_(["paid", "refunded"]),
            )
        )
        result = await self.db.execute(stmt)
        row = result.one()
        return int(row.total or 0), int(row.refunded_count or 0), float(row.revenue or 0)
