import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import String, Boolean, Text, ForeignKey
from sqlalchemy.dialects.postgresql import ARRAY, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class SitePage(Base):
    __tablename__ = "visitka_pages"

    tenant_id: Mapped[uuid.UUID] = mapped_column(index=True)
    name: Mapped[str] = mapped_column(String(100), default="Мой сайт")
    slug: Mapped[Optional[str]] = mapped_column(String(63), unique=True, index=True, nullable=True)
    meta_title: Mapped[Optional[str]] = mapped_column(String(60), nullable=True)
    meta_description: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    theme: Mapped[str] = mapped_column(String(20), default="default")
    primary_color: Mapped[str] = mapped_column(String(7), default="#3498db")
    font_family: Mapped[str] = mapped_column(String(100), default="Inter")
    is_published: Mapped[bool] = mapped_column(Boolean, default=False)
    custom_css: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    event_ids: Mapped[Optional[list[uuid.UUID]]] = mapped_column(
        ARRAY(UUID(as_uuid=True)), nullable=True
    )
    updated_at: Mapped[Optional[datetime]] = mapped_column(
        default=datetime.utcnow, onupdate=datetime.utcnow, nullable=True
    )

    sections: Mapped[list["Section"]] = relationship(
        back_populates="page",
        cascade="all, delete-orphan",
        order_by="Section.order",
    )
