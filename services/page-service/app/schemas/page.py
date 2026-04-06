import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class SiteCreate(BaseModel):
    name: str = Field(default="Мой сайт", min_length=1, max_length=100)
    slug: Optional[str] = Field(None, min_length=3, max_length=63, pattern=r"^[a-z0-9][a-z0-9-]*[a-z0-9]$")
    theme: str = Field(default="default", pattern=r"^(default|modern|minimal|dark)$")
    primary_color: str = Field(default="#3498db", pattern=r"^#[0-9a-fA-F]{6}$")
    font_family: str = Field(default="Inter", max_length=100)


class PageUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    slug: Optional[str] = Field(None, min_length=3, max_length=63, pattern=r"^[a-z0-9][a-z0-9-]*[a-z0-9]$")
    meta_title: Optional[str] = Field(None, max_length=60)
    meta_description: Optional[str] = Field(None, max_length=160)
    theme: Optional[str] = Field(None, pattern=r"^(default|modern|minimal|dark)$")
    primary_color: Optional[str] = Field(None, pattern=r"^#[0-9a-fA-F]{6}$")
    font_family: Optional[str] = Field(None, max_length=100)
    custom_css: Optional[str] = None
    event_ids: Optional[list[uuid.UUID]] = None


class SiteListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: Optional[str]
    is_published: bool
    event_ids: Optional[list[uuid.UUID]] = None
    created_at: datetime
    updated_at: Optional[datetime]


class PageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    tenant_id: uuid.UUID
    name: str
    slug: Optional[str]
    meta_title: Optional[str]
    meta_description: Optional[str]
    theme: str
    primary_color: str
    font_family: str
    is_published: bool
    custom_css: Optional[str]
    event_ids: Optional[list[uuid.UUID]]
    sections: list["SectionResponse"] = []


class SectionCreate(BaseModel):
    type: str = Field(pattern=r"^(hero|about|events|contacts|gallery)$")
    order: int = 0
    enabled: bool = True
    data: Optional[dict] = None


class SectionUpdate(BaseModel):
    enabled: Optional[bool] = None
    data: Optional[dict] = None


class SectionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    page_id: uuid.UUID
    type: str
    order: int
    enabled: bool
    data: Optional[dict]


class SectionReorder(BaseModel):
    ids: list[uuid.UUID]


class PublishToggle(BaseModel):
    is_published: bool


class PagePublicResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    tenant_id: uuid.UUID
    name: str
    slug: Optional[str]
    meta_title: Optional[str]
    meta_description: Optional[str]
    theme: str
    primary_color: str
    font_family: str
    custom_css: Optional[str]
    event_ids: Optional[list[uuid.UUID]]
    sections: list[SectionResponse] = []


class TemplateResponse(BaseModel):
    name: str
    description: str
    theme: str
    primary_color: str
    sections: list[SectionCreate]


class DayViews(BaseModel):
    date: str
    views: int


class SiteStatsResponse(BaseModel):
    total_views: int
    views_7d: int
    views_by_day: list[DayViews]


class SitesSummaryStats(BaseModel):
    total_sites: int
    published_sites: int
    total_views: int
