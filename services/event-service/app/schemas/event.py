import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


# --- Category ---

class CategoryCreate(BaseModel):
    name: str = Field(max_length=100)
    color: str = Field(default="#3498db", pattern=r"^#[0-9a-fA-F]{6}$")
    icon: str | None = Field(default=None, max_length=50)


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=100)
    color: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    icon: str | None = None


class CategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    tenant_id: uuid.UUID
    name: str
    color: str
    icon: str | None
    created_at: datetime


# --- Event ---

class EventCreate(BaseModel):
    title: str = Field(max_length=200)
    description: str | None = None
    category_id: uuid.UUID | None = None
    address: str | None = Field(default=None, max_length=500)
    city: str | None = Field(default=None, max_length=100)
    venue_name: str | None = Field(default=None, max_length=200)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    start_date: datetime
    end_date: datetime | None = None
    max_tickets: int | None = Field(default=None, ge=0)

    @field_validator('start_date', 'end_date', mode='after')
    @classmethod
    def strip_timezone(cls, v: datetime | None) -> datetime | None:
        if v is not None and v.tzinfo is not None:
            return v.replace(tzinfo=None)
        return v


class EventUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    description: str | None = None
    category_id: uuid.UUID | None = None
    address: str | None = Field(default=None, max_length=500)
    city: str | None = Field(default=None, max_length=100)
    venue_name: str | None = Field(default=None, max_length=200)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    start_date: datetime | None = None
    end_date: datetime | None = None
    max_tickets: int | None = Field(default=None, ge=0)

    @field_validator('start_date', 'end_date', mode='after')
    @classmethod
    def strip_timezone(cls, v: datetime | None) -> datetime | None:
        if v is not None and v.tzinfo is not None:
            return v.replace(tzinfo=None)
        return v


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    tenant_id: uuid.UUID
    title: str
    description: str | None
    category_id: uuid.UUID | None
    address: str | None
    city: str | None
    venue_name: str | None
    latitude: float | None
    longitude: float | None
    start_date: datetime
    end_date: datetime | None
    price_min: float | None = None
    price_max: float | None = None
    image_url: str | None
    max_tickets: int | None
    created_at: datetime
    updated_at: datetime | None
    category: CategoryResponse | None = None


class EventListResponse(BaseModel):
    items: list[EventResponse]
    total: int
    page: int
    per_page: int


# --- Geo ---

class ClusterItem(BaseModel):
    cluster_id: int
    count: int
    center_lat: float
    center_lon: float


class ClusterResponse(BaseModel):
    clusters: list[ClusterItem]
