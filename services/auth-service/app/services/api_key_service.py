import hashlib
import secrets
import uuid
from urllib.parse import urlparse

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.api_key import APIKey
from app.repositories.api_key_repository import APIKeyRepository
from app.schemas.api_key import APIKeyCreate, APIKeyResponse, APIKeyUpdateDomains


class APIKeyService:
    KEY_PREFIX = "evnt_"

    def __init__(self, session: AsyncSession):
        self.repo = APIKeyRepository(session)
        self.session = session

    @staticmethod
    def _hash_key(key: str) -> str:
        return hashlib.sha256(key.encode()).hexdigest()

    @staticmethod
    def _normalize_origin(origin: str) -> str:
        parsed = urlparse(origin)
        if parsed.scheme and parsed.netloc:
            return f"{parsed.scheme}://{parsed.netloc}".lower()
        return origin.rstrip("/").lower()

    def _generate_key(self) -> str:
        return f"{self.KEY_PREFIX}{secrets.token_urlsafe(32)}"

    async def generate_key(
        self, user_id: uuid.UUID, tenant_id: uuid.UUID, data: APIKeyCreate
    ) -> APIKeyResponse:
        raw_key = self._generate_key()
        key_hash = self._hash_key(raw_key)

        api_key = await self.repo.create(
            user_id=user_id,
            tenant_id=tenant_id,
            key_hash=key_hash,
            name=data.name,
            allowed_domains=data.allowed_domains,
        )
        await self.session.commit()

        return APIKeyResponse(
            id=api_key.id,
            name=api_key.name,
            key=raw_key,  # Only returned on create
            allowed_domains=api_key.allowed_domains,
            is_active=api_key.is_active,
            created_at=api_key.created_at,
        )

    async def validate_key(
        self, key: str, origin: str | None = None
    ) -> tuple[bool, uuid.UUID | None]:
        key_hash = self._hash_key(key)
        api_key = await self.repo.get_by_key_hash(key_hash)
        if not api_key:
            return False, None

        if api_key.allowed_domains and origin:
            normalized_origin = self._normalize_origin(origin)
            normalized_allowed = {self._normalize_origin(d) for d in api_key.allowed_domains}
            if normalized_origin not in normalized_allowed:
                return False, None

        return True, api_key.tenant_id

    async def revoke_key(self, key_id: uuid.UUID, user_id: uuid.UUID) -> None:
        # List user's keys via tenant to verify ownership
        api_key = await self.session.get(APIKey, key_id)
        if not api_key or api_key.user_id != user_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="API key not found",
            )

        await self.repo.deactivate(key_id)
        await self.session.commit()

    async def update_domains(
        self, key_id: uuid.UUID, user_id: uuid.UUID, data: APIKeyUpdateDomains
    ) -> APIKeyResponse:
        api_key = await self.session.get(APIKey, key_id)
        if not api_key or api_key.user_id != user_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="API key not found",
            )
        updated = await self.repo.update_domains(key_id, data.allowed_domains)
        await self.session.commit()
        return APIKeyResponse(
            id=updated.id,
            name=updated.name,
            allowed_domains=updated.allowed_domains,
            is_active=updated.is_active,
            created_at=updated.created_at,
        )

    async def list_keys(self, tenant_id: uuid.UUID) -> list[APIKeyResponse]:
        keys = await self.repo.list_by_tenant(tenant_id)
        return [
            APIKeyResponse(
                id=k.id,
                name=k.name,
                allowed_domains=k.allowed_domains,
                is_active=k.is_active,
                created_at=k.created_at,
            )
            for k in keys
        ]
