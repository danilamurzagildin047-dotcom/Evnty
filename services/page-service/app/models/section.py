import uuid
from typing import Optional

from sqlalchemy import String, Boolean, Integer, ForeignKey
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Section(Base):
    __tablename__ = "sections"

    page_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("pages.visitka_pages.id", ondelete="CASCADE"), index=True
    )
    type: Mapped[str] = mapped_column(String(20))
    order: Mapped[int] = mapped_column(Integer, default=0)
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    data: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True, default=dict)

    page: Mapped["SitePage"] = relationship(back_populates="sections")  # type: ignore[name-defined]
