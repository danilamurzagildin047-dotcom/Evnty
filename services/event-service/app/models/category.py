import uuid

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Category(Base):
    __tablename__ = "categories"

    tenant_id: Mapped[uuid.UUID] = mapped_column(index=True)
    name: Mapped[str] = mapped_column(String(100))
    color: Mapped[str] = mapped_column(String(7), default="#3498db")
    icon: Mapped[str | None] = mapped_column(String(50), nullable=True)

    events: Mapped[list["Event"]] = relationship(back_populates="category", lazy="noload")
