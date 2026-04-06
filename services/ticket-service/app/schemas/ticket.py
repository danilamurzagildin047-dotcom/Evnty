import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


# --- TicketCategory ---

class TicketCategoryCreate(BaseModel):
    event_id: uuid.UUID
    name: str = Field(..., min_length=1, max_length=100)
    price: float = Field(..., ge=0)
    max_quantity: int = Field(..., ge=1)
    is_active: bool = True


class TicketCategoryUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=100)
    price: float | None = Field(default=None, ge=0)
    max_quantity: int | None = Field(default=None, ge=1)
    is_active: bool | None = None


class TicketCategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    event_id: uuid.UUID
    name: str
    price: float
    max_quantity: int
    sold_count: int
    is_active: bool
    created_at: datetime


# --- Order ---

class OrderItemCreate(BaseModel):
    ticket_category_id: uuid.UUID
    quantity: int = Field(..., ge=1, le=10)


class OrderCreate(BaseModel):
    event_id: uuid.UUID
    customer_email: str = Field(..., max_length=255)
    customer_name: str = Field(..., min_length=1, max_length=255)
    customer_phone: str | None = Field(default=None, max_length=20)
    items: list[OrderItemCreate] = Field(..., min_length=1)


class OrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    event_id: uuid.UUID
    tenant_id: uuid.UUID
    customer_email: str
    customer_name: str
    customer_phone: str | None
    total_amount: float
    refunded_amount: float
    status: str
    payment_id: str | None
    items_data: list | None
    created_at: datetime
    updated_at: datetime | None


class OrderCreateResponse(BaseModel):
    order_id: uuid.UUID
    confirmation_url: str


class OrderListResponse(BaseModel):
    items: list[OrderResponse]
    total: int
    page: int
    per_page: int


# --- Ticket ---

class TicketResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    order_id: uuid.UUID
    ticket_category_id: uuid.UUID
    qr_code_url: str | None
    qr_data: str
    is_used: bool
    used_at: datetime | None
    deactivation_reason: str | None
    created_at: datetime


class TicketTableItem(BaseModel):
    id: uuid.UUID
    order_id: uuid.UUID
    ticket_category_id: uuid.UUID
    qr_code_url: str | None
    qr_data: str
    is_used: bool
    used_at: datetime | None
    deactivation_reason: str | None
    created_at: datetime
    customer_name: str
    customer_email: str
    order_status: str
    category_name: str | None
    category_price: float | None
    payment_id: str | None
    order_created_at: datetime


class TicketTableListResponse(BaseModel):
    items: list[TicketTableItem]
    total: int
    page: int
    per_page: int


class TicketVerifyResponse(BaseModel):
    valid: bool
    message: str
    ticket: TicketResponse | None = None
    event_title: str | None = None
    category_name: str | None = None


class TicketDashboardStats(BaseModel):
    total_sold: int
    total_refunded: int
    revenue: float


# --- Stats ---

class CategoryStats(BaseModel):
    name: str
    sold: int
    max_quantity: int
    revenue: float


class TicketStats(BaseModel):
    total_tickets: int
    sold_tickets: int
    total_revenue: float
    categories: list[CategoryStats]


# --- Webhook ---

class YooKassaWebhookPayload(BaseModel):
    type: str
    event: str
    object: dict
