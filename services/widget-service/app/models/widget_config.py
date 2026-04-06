import uuid
from datetime import datetime

from sqlalchemy import Boolean, Integer, String, Text, Float
from sqlalchemy.dialects.postgresql import ARRAY, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class WidgetConfig(Base):
    __tablename__ = "widget_configs"

    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), default="Мой виджет")

    # Привязанные события (если пусто — показываются все)
    event_ids: Mapped[list[uuid.UUID] | None] = mapped_column(ARRAY(UUID(as_uuid=True)), nullable=True)

    # Цвета
    primary_color: Mapped[str] = mapped_column(String(7), default="#3498db")
    secondary_color: Mapped[str] = mapped_column(String(7), default="#f0f4f8")
    marker_color: Mapped[str | None] = mapped_column(String(7), nullable=True)

    # Тема и шрифт
    theme: Mapped[str] = mapped_column(String(10), default="light")
    font_family: Mapped[str] = mapped_column(String(30), default="system")

    # Карта
    map_height: Mapped[int] = mapped_column(Integer, default=400)
    map_type: Mapped[str] = mapped_column(String(15), default="vector")
    cluster_grid_size: Mapped[int] = mapped_column(Integer, default=64)

    # Раскладка
    layout: Mapped[str] = mapped_column(String(20), default="vertical")

    # Видимость блоков
    show_list: Mapped[bool] = mapped_column(Boolean, default=True)
    show_search: Mapped[bool] = mapped_column(Boolean, default=True)
    show_map: Mapped[bool] = mapped_column(Boolean, default=True)

    # Фильтры
    enabled_filters: Mapped[list[str] | None] = mapped_column(ARRAY(String(20)), default=list)

    # Карточки событий
    event_card_style: Mapped[str] = mapped_column(String(10), default="compact")
    card_border_radius: Mapped[int] = mapped_column(Integer, default=8)
    card_shadow: Mapped[str] = mapped_column(String(10), default="soft")
    show_price: Mapped[bool] = mapped_column(Boolean, default=True)
    show_date: Mapped[bool] = mapped_column(Boolean, default=True)
    show_image: Mapped[bool] = mapped_column(Boolean, default=False)
    date_format: Mapped[str] = mapped_column(String(10), default="short")
    event_link_target: Mapped[str] = mapped_column(String(10), default="_blank")

    # Список событий
    events_per_page: Mapped[int] = mapped_column(Integer, default=20)
    default_sort: Mapped[str] = mapped_column(String(20), default="date_asc")
    list_display: Mapped[str] = mapped_column(String(10), default="scroll")

    # Контентные поля
    header_text: Mapped[str | None] = mapped_column(String(100), nullable=True)
    search_placeholder: Mapped[str | None] = mapped_column(String(100), nullable=True)
    show_more_url: Mapped[str | None] = mapped_column(String(255), nullable=True)

    # Доступ к виджету
    allowed_domains: Mapped[list[str]] = mapped_column(ARRAY(String(255)), default=list)
    embed_api_key: Mapped[str | None] = mapped_column(String(255), nullable=True)
    embed_api_key_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)

    # Устаревшие (оставлены для совместимости с БД)
    marker_icon: Mapped[str | None] = mapped_column(String(50), nullable=True)
    map_center_lat: Mapped[float] = mapped_column(Float, default=55.7558)
    map_center_lon: Mapped[float] = mapped_column(Float, default=37.6173)
    map_zoom: Mapped[int] = mapped_column(Integer, default=10)
    max_events: Mapped[int] = mapped_column(Integer, default=100)
    border_radius: Mapped[int] = mapped_column(Integer, default=8)
    custom_css: Mapped[str | None] = mapped_column(Text, nullable=True)

    updated_at: Mapped[datetime | None] = mapped_column(nullable=True)
