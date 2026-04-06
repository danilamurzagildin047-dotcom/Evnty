import uuid

from fastapi import APIRouter, Depends, Query
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_db, get_redis
from app.middleware.auth import get_current_user
from app.models.user import User
from app.schemas.api_key import APIKeyCreate, APIKeyResponse, APIKeyUpdateDomains
from app.services.api_key_service import APIKeyService

router = APIRouter(prefix="/api-keys", tags=["api-keys"])


@router.post("", response_model=APIKeyResponse, status_code=201)
async def create_api_key(
    data: APIKeyCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
):
    service = APIKeyService(session)
    return await service.generate_key(current_user.id, current_user.id, data)


@router.get("", response_model=list[APIKeyResponse])
async def list_api_keys(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
):
    service = APIKeyService(session)
    return await service.list_keys(current_user.id)


@router.patch("/{key_id}/domains", response_model=APIKeyResponse)
async def update_api_key_domains(
    key_id: uuid.UUID,
    data: APIKeyUpdateDomains,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
):
    service = APIKeyService(session)
    return await service.update_domains(key_id, current_user.id, data)


@router.delete("/{key_id}", status_code=204)
async def revoke_api_key(
    key_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
):
    service = APIKeyService(session)
    await service.revoke_key(key_id, current_user.id)


@router.post("/validate")
async def validate_api_key(
    key: str,
    origin: str | None = None,
    session: AsyncSession = Depends(get_db),
):
    service = APIKeyService(session)
    valid, tenant_id = await service.validate_key(key, origin)
    return {"valid": valid, "tenant_id": str(tenant_id) if tenant_id else None}
