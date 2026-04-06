import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class APIKeyCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    allowed_domains: list[str] = Field(default_factory=list)


class APIKeyUpdateDomains(BaseModel):
    allowed_domains: list[str] = Field(default_factory=list)


class APIKeyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    key: str | None = None  # Only returned on create
    allowed_domains: list[str]
    is_active: bool
    created_at: datetime
