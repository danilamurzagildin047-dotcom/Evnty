import logging
import uuid
from decimal import Decimal

import httpx
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.order import OrderStatus
from app.models.ticket import Ticket
from app.repositories.order_repository import OrderRepository
from app.repositories.ticket_category_repository import TicketCategoryRepository
from app.repositories.ticket_repository import TicketRepository
from app.schemas.ticket import (
    CategoryStats,
    OrderCreate,
    OrderCreateResponse,
    OrderListResponse,
    OrderResponse,
    TicketResponse,
    TicketStats,
    TicketVerifyResponse,
)
from app.services.qr_service import QRService
from app.services.rabbitmq_service import RabbitMQService
from app.services.storage_service import StorageService
from app.services.yookassa_service import YooKassaService

logger = logging.getLogger(__name__)


class OrderService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.order_repo = OrderRepository(db)
        self.category_repo = TicketCategoryRepository(db)
        self.ticket_repo = TicketRepository(db)
        self.storage = StorageService()

    async def _validate_event(self, event_id: uuid.UUID) -> str:
        async with httpx.AsyncClient() as client:
            resp = await client.get(f"{settings.event_service_url}/{event_id}")
            if resp.status_code != 200:
                raise ValueError("Событие не найдено")
            return resp.json().get("title", "Событие")

    async def _get_event(self, event_id: uuid.UUID) -> dict:
        async with httpx.AsyncClient() as client:
            resp = await client.get(f"{settings.event_service_url}/{event_id}")
            if resp.status_code != 200:
                raise ValueError("Событие не найдено")
            return resp.json()

    async def _get_tenant_yookassa(self, tenant_id: uuid.UUID) -> tuple[str | None, str | None]:
        try:
            async with httpx.AsyncClient() as client:
                resp = await client.get(
                    f"{settings.auth_service_url}/internal/users/{tenant_id}/yookassa"
                )
                if resp.status_code == 200:
                    data = resp.json()
                    return data.get("shop_id"), data.get("secret_key")
        except Exception:
            logger.warning("Не удалось получить YooKassa кредиты для tenant %s", tenant_id)
        return None, None

    async def create_order(
        self, tenant_id: uuid.UUID, data: OrderCreate
    ) -> OrderCreateResponse:
        total = Decimal("0")
        items_info = []

        for item in data.items:
            category = await self.category_repo.get_by_id(item.ticket_category_id)
            if not category:
                raise ValueError(
                    f"Категория билетов {item.ticket_category_id} не найдена"
                )
            if not category.is_active:
                raise ValueError(f"Категория '{category.name}' недоступна")

            available = category.max_quantity - category.sold_count
            if available < item.quantity:
                raise ValueError(
                    f"Недостаточно билетов в категории '{category.name}': "
                    f"доступно {available}"
                )
            total += category.price * item.quantity
            items_info.append((category, item.quantity))

        # Получаем tenant_id из события (категория принадлежит событию организатора)
        event_data = await self._get_event(data.event_id)
        event_tenant_id = uuid.UUID(event_data["tenant_id"]) if event_data.get("tenant_id") else tenant_id

        order = await self.order_repo.create(event_tenant_id, data, float(total))

        # Получаем YooKassa-кредиты организатора
        shop_id, secret_key = await self._get_tenant_yookassa(event_tenant_id)

        payment = await YooKassaService.create_payment(
            order_id=order.id,
            amount=float(total),
            description=f"Заказ билетов #{str(order.id)[:8]}",
            shop_id=shop_id,
            secret_key=secret_key,
        )

        payment_id = payment["id"]
        confirmation_url = payment["confirmation"]["confirmation_url"]

        await self.order_repo.update_status(order, OrderStatus.PENDING, payment_id)

        return OrderCreateResponse(
            order_id=order.id, confirmation_url=confirmation_url
        )

    async def process_webhook(self, payment_data: dict) -> None:
        payment_obj = payment_data.get("object", {})
        payment_id = payment_obj.get("id")
        status = payment_obj.get("status")
        metadata = payment_obj.get("metadata", {})
        order_id_str = metadata.get("order_id")

        if not order_id_str or not payment_id:
            return

        order = await self.order_repo.get_by_id(uuid.UUID(order_id_str))
        if not order:
            return

        if status == "succeeded" and order.status == OrderStatus.PENDING:
            await self.order_repo.update_status(order, OrderStatus.PAID, payment_id)

            tickets = []
            categories = await self.category_repo.list_by_event(order.event_id)
            cat_map = {c.id: c for c in categories}

            existing_tickets = await self.ticket_repo.list_by_order(order.id)
            if existing_tickets:
                return

            ticket_index = 0
            for item in order.items_data or []:
                cat_id = uuid.UUID(item["category_id"])
                quantity = item["quantity"]
                for _ in range(quantity):
                    qr_data = QRService.generate_qr_data(order.id, ticket_index)
                    qr_bytes = QRService.generate_qr_image(qr_data)

                    key = f"qr/{order.id}/{qr_data}.png"
                    qr_url = await self.storage.upload_qr(key, qr_bytes)

                    ticket = Ticket(
                        order_id=order.id,
                        ticket_category_id=cat_id,
                        qr_code_url=qr_url,
                        qr_data=qr_data,
                    )
                    tickets.append(ticket)
                    ticket_index += 1

                await self.category_repo.increment_sold(cat_id, quantity)

            if tickets:
                await self.ticket_repo.create_bulk(tickets)

            # Получаем данные мероприятия для письма
            event_title = ""
            event_date = ""
            event_address = ""
            try:
                async with httpx.AsyncClient() as client:
                    resp = await client.get(
                        f"{settings.event_service_url}/{order.event_id}"
                    )
                    if resp.status_code == 200:
                        ev = resp.json()
                        event_title = ev.get("title", "")
                        event_date = ev.get("start_date", "")
                        event_address = ev.get("address", "") or ""
                        if ev.get("city"):
                            event_address = (
                                f"{event_address}, {ev['city']}"
                                if event_address
                                else ev["city"]
                            )
            except Exception:
                logger.warning("Не удалось получить данные мероприятия %s", order.event_id)

            # Формируем массив билетов для email-шаблона
            tickets_payload = []
            for t in tickets:
                cat = cat_map.get(t.ticket_category_id)
                tickets_payload.append(
                    {
                        "ticket_type": cat.name if cat else "Билет",
                        "code": t.qr_data,
                        "qr_url": t.qr_code_url or "",
                    }
                )

            await RabbitMQService.publish_ticket_purchased(
                {
                    "order_id": str(order.id),
                    "event_id": str(order.event_id),
                    "email": order.customer_email,
                    "customer_name": order.customer_name,
                    "total_amount": str(order.total_amount),
                    "tickets_count": len(tickets),
                    "event_title": event_title,
                    "event_date": event_date,
                    "event_address": event_address,
                    "tickets": tickets_payload,
                }
            )

        elif status == "canceled":
            await self.order_repo.update_status(
                order, OrderStatus.CANCELLED, payment_id
            )

    async def get_order(self, order_id: uuid.UUID) -> OrderResponse:
        order = await self.order_repo.get_by_id(order_id)
        if not order:
            raise ValueError("Заказ не найден")

        # Если заказ ещё не оплачен — проверяем статус у YooKassa
        if (
            order.status == OrderStatus.PENDING
            and order.payment_id
            and not order.payment_id.startswith("mock_")
            and not settings.yookassa_mock
        ):
            try:
                shop_id, secret_key = await self._get_tenant_yookassa(order.tenant_id)
                payment = await YooKassaService.get_payment(
                    order.payment_id, shop_id=shop_id, secret_key=secret_key
                )
                yk_status = payment.get("status")
                if yk_status == "succeeded":
                    fake_payload = {
                        "event": "payment.succeeded",
                        "object": payment,
                    }
                    await self.process_webhook(fake_payload)
                    order = await self.order_repo.get_by_id(order_id)
                elif yk_status == "canceled":
                    await self.order_repo.update_status(
                        order, OrderStatus.CANCELLED, order.payment_id
                    )
                    order = await self.order_repo.get_by_id(order_id)
            except Exception as e:
                logger.warning("Не удалось проверить статус платежа %s: %s", order.payment_id, e)

        return OrderResponse.model_validate(order)

    async def list_orders(
        self,
        tenant_id: uuid.UUID,
        event_id: uuid.UUID | None = None,
        status: str | None = None,
        page: int = 1,
        per_page: int = 20,
    ) -> OrderListResponse:
        orders, total = await self.order_repo.list_by_tenant(
            tenant_id, event_id, status, page, per_page
        )
        return OrderListResponse(
            items=[OrderResponse.model_validate(o) for o in orders],
            total=total,
            page=page,
            per_page=per_page,
        )

    async def get_tickets_by_order(
        self, order_id: uuid.UUID
    ) -> list[TicketResponse]:
        tickets = await self.ticket_repo.list_by_order(order_id)
        return [TicketResponse.model_validate(t) for t in tickets]

    async def list_tickets_for_event(
        self,
        tenant_id: uuid.UUID,
        event_id: uuid.UUID,
        page: int = 1,
        per_page: int = 50,
    ):
        from app.schemas.ticket import TicketTableItem, TicketTableListResponse

        rows, total = await self.ticket_repo.list_by_event(event_id, tenant_id, page, per_page)
        categories = await self.category_repo.list_by_event(event_id)
        cat_map = {c.id: c for c in categories}

        items = []
        for ticket, order in rows:
            cat = cat_map.get(ticket.ticket_category_id)
            items.append(TicketTableItem(
                id=ticket.id,
                order_id=order.id,
                ticket_category_id=ticket.ticket_category_id,
                qr_code_url=ticket.qr_code_url,
                qr_data=ticket.qr_data,
                is_used=ticket.is_used,
                used_at=ticket.used_at,
                deactivation_reason=ticket.deactivation_reason,
                created_at=ticket.created_at,
                customer_name=order.customer_name,
                customer_email=order.customer_email,
                order_status=order.status.value if hasattr(order.status, "value") else str(order.status),
                category_name=cat.name if cat else None,
                category_price=float(cat.price) if cat else None,
                payment_id=order.payment_id,
                order_created_at=order.created_at,
            ))
        return TicketTableListResponse(items=items, total=total, page=page, per_page=per_page)

    async def list_tickets_for_dashboard(
        self,
        tenant_id: uuid.UUID,
        page: int = 1,
        per_page: int = 10,
    ):
        from app.schemas.ticket import TicketTableItem, TicketTableListResponse

        rows, total = await self.ticket_repo.list_by_tenant(tenant_id, page, per_page)

        items = []
        for ticket, order in rows:
            # category_name and category_price are fetched lazily per ticket
            cat = await self.category_repo.get_by_id(ticket.ticket_category_id)
            items.append(TicketTableItem(
                id=ticket.id,
                order_id=order.id,
                ticket_category_id=ticket.ticket_category_id,
                qr_code_url=ticket.qr_code_url,
                qr_data=ticket.qr_data,
                is_used=ticket.is_used,
                used_at=ticket.used_at,
                deactivation_reason=ticket.deactivation_reason,
                created_at=ticket.created_at,
                customer_name=order.customer_name,
                customer_email=order.customer_email,
                order_status=order.status.value if hasattr(order.status, "value") else str(order.status),
                category_name=cat.name if cat else None,
                category_price=float(cat.price) if cat else None,
                payment_id=order.payment_id,
                order_created_at=order.created_at,
            ))
        return TicketTableListResponse(items=items, total=total, page=page, per_page=per_page)

    async def get_dashboard_stats(self, tenant_id: uuid.UUID):
        from app.schemas.ticket import TicketDashboardStats

        total_sold, total_refunded, revenue = await self.ticket_repo.get_tenant_stats(tenant_id)
        return TicketDashboardStats(
            total_sold=total_sold,
            total_refunded=total_refunded,
            revenue=revenue,
        )
        ticket = await self.ticket_repo.get_by_qr_data(qr_data)
        if not ticket:
            return TicketVerifyResponse(valid=False, message="Билет не найден")

        if ticket.is_used:
            return TicketVerifyResponse(
                valid=False,
                message="Билет уже использован",
                ticket=TicketResponse.model_validate(ticket),
            )

        order = await self.order_repo.get_by_id(ticket.order_id)
        if not order or order.status != OrderStatus.PAID:
            return TicketVerifyResponse(
                valid=False, message="Заказ не оплачен"
            )

        await self.ticket_repo.mark_used(ticket, reason="used")

        category = await self.category_repo.get_by_id(ticket.ticket_category_id)

        return TicketVerifyResponse(
            valid=True,
            message="Билет действителен",
            ticket=TicketResponse.model_validate(ticket),
            category_name=category.name if category else None,
        )

    async def get_stats(self, event_id: uuid.UUID) -> TicketStats:
        categories = await self.category_repo.list_by_event(event_id)

        total_tickets = 0
        sold_tickets = 0
        total_revenue = Decimal("0")
        cat_stats = []

        for cat in categories:
            total_tickets += cat.max_quantity
            sold_tickets += cat.sold_count
            revenue = cat.price * cat.sold_count
            total_revenue += revenue

            cat_stats.append(
                CategoryStats(
                    name=cat.name,
                    sold=cat.sold_count,
                    max_quantity=cat.max_quantity,
                    revenue=float(revenue),
                )
            )

        return TicketStats(
            total_tickets=total_tickets,
            sold_tickets=sold_tickets,
            total_revenue=float(total_revenue),
            categories=cat_stats,
        )

    async def refund_ticket(self, ticket_id: uuid.UUID) -> TicketResponse:
        """Refund a single ticket. Makes a partial YooKassa refund for the ticket price."""
        ticket = await self.ticket_repo.get_by_id(ticket_id)
        if not ticket:
            raise ValueError("Билет не найден")
        if ticket.deactivation_reason == "refunded":
            raise ValueError("Билет уже возвращён")

        order = await self.order_repo.get_by_id(ticket.order_id)
        if not order:
            raise ValueError("Заказ не найден")
        if order.status not in (OrderStatus.PAID, OrderStatus.REFUNDED):
            raise ValueError("Возврат возможен только для оплаченных заказов")

        category = await self.category_repo.get_by_id(ticket.ticket_category_id)
        if not category:
            raise ValueError("Категория билета не найдена")

        # Check if this is the last non-refunded ticket — to avoid float rounding issues
        # use the remaining order balance instead of category.price for the last ticket
        remaining_before = await self.ticket_repo.count_non_refunded_in_order(order.id)
        if remaining_before == 1:
            # This is the last ticket: refund the exact remaining balance
            already_refunded = await self.ticket_repo.sum_refunded_amount_in_order(order.id)
            refund_amount = round(float(order.total_amount) - already_refunded, 2)
        else:
            refund_amount = float(category.price)

        is_mock = (
            settings.yookassa_mock
            or not order.payment_id
            or str(order.payment_id).startswith("mock_")
        )

        if not is_mock:
            shop_id, secret_key = await self._get_tenant_yookassa(order.tenant_id)
            if not shop_id or not secret_key:
                is_mock = True

        if not is_mock and order.payment_id:
            await YooKassaService.create_refund(
                order.payment_id,
                refund_amount,
                shop_id=shop_id,
                secret_key=secret_key,
            )

        await self.ticket_repo.mark_refunded(ticket)
        await self.category_repo.decrement_sold(ticket.ticket_category_id, 1)

        # Обновляем сумму возврата на заказе
        order.refunded_amount = round(float(order.refunded_amount) + refund_amount, 2)

        # If all tickets in the order are now refunded — mark order as refunded too
        if remaining_before == 1:
            await self.order_repo.update_status(order, OrderStatus.REFUNDED)
        else:
            from datetime import datetime
            order.updated_at = datetime.utcnow()
            await self.order_repo.db.commit()
            await self.order_repo.db.refresh(order)

        return TicketResponse.model_validate(ticket)

    async def refund_order(self, order_id: uuid.UUID) -> OrderResponse:
        order = await self.order_repo.get_by_id(order_id)
        if not order:
            raise ValueError("Заказ не найден")
        if order.status != OrderStatus.PAID:
            raise ValueError("Возврат возможен только для оплаченных заказов")

        is_mock = (
            settings.yookassa_mock
            or not order.payment_id
            or str(order.payment_id).startswith("mock_")
        )

        shop_id: str | None = None
        secret_key: str | None = None

        if not is_mock:
            # Получаем YooKassa-кредиты организатора
            shop_id, secret_key = await self._get_tenant_yookassa(order.tenant_id)
            if not shop_id or not secret_key:
                # Нет настроенных credentials — считаем тестовым окружением
                is_mock = True

        if not is_mock and order.payment_id:
            await YooKassaService.create_refund(
                order.payment_id,
                float(order.total_amount),
                shop_id=shop_id,
                secret_key=secret_key,
            )

        await self.order_repo.update_status(order, OrderStatus.REFUNDED)
        await self.ticket_repo.mark_refunded_by_order(order.id)
        for item in order.items_data or []:
            cat_id = uuid.UUID(item["category_id"])
            await self.category_repo.decrement_sold(cat_id, item["quantity"])
        # Фиксируем полный возврат
        order.refunded_amount = float(order.total_amount)
        await self.order_repo.db.commit()
        await self.order_repo.db.refresh(order)
        return OrderResponse.model_validate(order)
