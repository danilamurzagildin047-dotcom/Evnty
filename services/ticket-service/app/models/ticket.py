import uuid
from datetime import datetime

from sqlalchemy import Boolean, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class Ticket(Base):
    __tablename__ = "tickets"

    order_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), index=True, nullable=False
    )
    ticket_category_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), index=True, nullable=False
    )
    qr_code_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    qr_data: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    is_used: Mapped[bool] = mapped_column(Boolean, default=False)
    used_at: Mapped[datetime | None] = mapped_column(nullable=True)
    # "used" = QR scanned, "deactivated" = manually deactivated, "refunded" = order refunded
    deactivation_reason: Mapped[str | None] = mapped_column(String(20), nullable=True)
