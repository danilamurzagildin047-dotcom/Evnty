import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class WidgetConfigCreate(BaseModel):
    name: str = Field(default="Мой виджет", max_length=100)
    event_ids: list[uuid.UUID] | None = Field(default_factory=list)
    primary_color: str = Field(default="#3498db", pattern=r"^#[0-9a-fA-F]{6}$")
    secondary_color: str = Field(default="#f0f4f8", pattern=r"^#[0-9a-fA-F]{6}$")
    marker_color: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    theme: str = Field(default="light", pattern=r"^(light|dark)$")
    font_family: str = Field(default="system", pattern=r"^(system|roboto|inter|montserrat|open-sans|lato|nunito|raleway|pt-sans|source-sans|ubuntu)$")
    enabled_filters: list[str] = Field(default_factory=lambda: ["date", "category", "city", "price"])
    show_list: bool = True
    show_search: bool = True
    show_map: bool = True
    layout: str = Field(default="vertical", pattern=r"^(vertical|map_bottom)$")
    map_height: int = Field(default=400, ge=200, le=800)
    map_type: str = Field(default="vector", pattern=r"^(vector|satellite)$")
    cluster_grid_size: int = Field(default=64, ge=32, le=256)
    event_card_style: str = Field(default="compact", pattern=r"^(compact|full)$")
    card_border_radius: int = Field(default=8, ge=0, le=24)
    card_shadow: str = Field(default="soft", pattern=r"^(none|soft|strong)$")
    show_price: bool = True
    show_date: bool = True
    show_image: bool = False
    date_format: str = Field(default="short", pattern=r"^(short|full)$")
    event_link_target: str = Field(default="_blank", pattern=r"^(_blank|_self)$")
    events_per_page: int = Field(default=20, ge=5, le=100)
    default_sort: str = Field(default="date_asc", pattern=r"^(date_asc|date_desc|price_asc)$")
    list_display: str = Field(default="scroll", pattern=r"^(scroll|full)$")
    header_text: str | None = Field(default=None, max_length=100)
    search_placeholder: str | None = Field(default=None, max_length=100)
    show_more_url: str | None = Field(default=None, max_length=255)
    allowed_domains: list[str] = Field(default_factory=list)


class WidgetConfigUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=100)
    event_ids: list[uuid.UUID] | None = None
    primary_color: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    secondary_color: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    marker_color: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    theme: str | None = Field(default=None, pattern=r"^(light|dark)$")
    font_family: str | None = Field(default=None, pattern=r"^(system|roboto|inter|montserrat|open-sans|lato|nunito|raleway|pt-sans|source-sans|ubuntu)$")
    enabled_filters: list[str] | None = None
    show_list: bool | None = None
    show_search: bool | None = None
    show_map: bool | None = None
    layout: str | None = Field(default=None, pattern=r"^(vertical|map_bottom)$")
    map_height: int | None = Field(default=None, ge=200, le=800)
    map_type: str | None = Field(default=None, pattern=r"^(vector|satellite)$")
    cluster_grid_size: int | None = Field(default=None, ge=32, le=256)
    event_card_style: str | None = Field(default=None, pattern=r"^(compact|full)$")
    card_border_radius: int | None = Field(default=None, ge=0, le=24)
    card_shadow: str | None = Field(default=None, pattern=r"^(none|soft|strong)$")
    show_price: bool | None = None
    show_date: bool | None = None
    show_image: bool | None = None
    date_format: str | None = Field(default=None, pattern=r"^(short|full)$")
    event_link_target: str | None = Field(default=None, pattern=r"^(_blank|_self)$")
    events_per_page: int | None = Field(default=None, ge=5, le=100)
    default_sort: str | None = Field(default=None, pattern=r"^(date_asc|date_desc|price_asc)$")
    list_display: str | None = Field(default=None, pattern=r"^(scroll|full)$")
    header_text: str | None = None
    search_placeholder: str | None = None
    show_more_url: str | None = None
    allowed_domains: list[str] | None = None


class WidgetConfigResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    tenant_id: uuid.UUID
    name: str
    event_ids: list[uuid.UUID] | None
    primary_color: str
    secondary_color: str
    marker_color: str | None
    theme: str
    font_family: str
    enabled_filters: list[str] | None
    show_list: bool
    show_search: bool
    show_map: bool
    layout: str
    map_height: int
    map_type: str
    cluster_grid_size: int
    event_card_style: str
    card_border_radius: int
    card_shadow: str
    show_price: bool
    show_date: bool
    show_image: bool
    date_format: str
    event_link_target: str
    events_per_page: int
    default_sort: str
    list_display: str
    header_text: str | None
    search_placeholder: str | None
    show_more_url: str | None
    allowed_domains: list[str]
    embed_api_key: str | None
    created_at: datetime
    updated_at: datetime | None


class WidgetInitResponse(BaseModel):
    """Ответ /init для виджета — конфиг без tenant_id."""
    primary_color: str
    secondary_color: str
    marker_color: str | None
    theme: str
    font_family: str
    enabled_filters: list[str] | None
    show_list: bool
    show_search: bool
    show_map: bool
    layout: str
    map_height: int
    map_type: str
    cluster_grid_size: int
    event_card_style: str
    card_border_radius: int
    card_shadow: str
    show_price: bool
    show_date: bool
    show_image: bool
    date_format: str
    event_link_target: str
    events_per_page: int
    default_sort: str
    list_display: str
    header_text: str | None
    search_placeholder: str | None
    show_more_url: str | None


class WidgetListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    event_ids: list[uuid.UUID] | None
    created_at: datetime
    updated_at: datetime | None


class ValidateKeyResponse(BaseModel):
    valid: bool
    tenant_id: uuid.UUID | None = None
