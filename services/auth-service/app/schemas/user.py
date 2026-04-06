import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserUpdate(BaseModel):
    first_name: str | None = Field(None, min_length=1, max_length=100)
    last_name: str | None = Field(None, min_length=1, max_length=100)


class YooKassaSettingsUpdate(BaseModel):
    yookassa_shop_id: str | None = Field(None, max_length=100)
    yookassa_secret_key: str | None = Field(None, max_length=255)


class YooKassaVerifyRequest(BaseModel):
    yookassa_shop_id: str = Field(max_length=100)
    yookassa_secret_key: str = Field(max_length=255)


class YooKassaVerifyResponse(BaseModel):
    valid: bool
    account_id: str | None = None
    account_type: str | None = None
    test: bool | None = None
    detail: str | None = None


class YooKassaSettingsResponse(BaseModel):
    yookassa_shop_id: str | None
    yookassa_configured: bool


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    first_name: str
    last_name: str
    is_active: bool
    is_verified: bool
    yookassa_shop_id: str | None = None
    yookassa_configured: bool = False
    created_at: datetime

    @classmethod
    def model_validate(cls, obj, **kwargs):
        instance = super().model_validate(obj, **kwargs)
        instance.yookassa_configured = bool(
            getattr(obj, 'yookassa_shop_id', None) and
            getattr(obj, 'yookassa_secret_key', None)
        )
        return instance
