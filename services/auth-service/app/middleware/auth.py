from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_db, get_redis
from app.models.user import User
from app.services.auth_service import AuthService

security = HTTPBearer()
security_optional = HTTPBearer(auto_error=False)


async def get_auth_service(
    session: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
) -> AuthService:
    return AuthService(session, redis)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    auth_service: AuthService = Depends(get_auth_service),
) -> User:
    return await auth_service.get_current_user(credentials.credentials)


async def get_current_user_optional(
    credentials: HTTPAuthorizationCredentials | None = Depends(security_optional),
    auth_service: AuthService = Depends(get_auth_service),
) -> User | None:
    if not credentials:
        return None
    try:
        return await auth_service.get_current_user(credentials.credentials)
    except HTTPException:
        return None
