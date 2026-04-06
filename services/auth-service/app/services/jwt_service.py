import uuid
from datetime import datetime, timedelta, timezone

from jose import JWTError, jwt
from redis.asyncio import Redis

from app.config import settings
from app.schemas.token import TokenPayload


class JWTService:
    BLACKLIST_PREFIX = "bl:"

    def __init__(self, redis: Redis):
        self.redis = redis

    def create_access_token(self, user_id: uuid.UUID, email: str) -> str:
        expire = datetime.now(timezone.utc) + timedelta(
            minutes=settings.jwt_access_token_expire_minutes
        )
        payload = {
            "sub": str(user_id),
            "email": email,
            "exp": expire,
            "type": "access",
        }
        return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)

    def create_refresh_token(self, user_id: uuid.UUID, email: str) -> str:
        expire = datetime.now(timezone.utc) + timedelta(
            days=settings.jwt_refresh_token_expire_days
        )
        payload = {
            "sub": str(user_id),
            "email": email,
            "exp": expire,
            "type": "refresh",
        }
        return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)

    def verify_token(self, token: str, expected_type: str = "access") -> TokenPayload:
        try:
            payload = jwt.decode(
                token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm]
            )
        except JWTError as e:
            raise ValueError(f"Invalid token: {e}") from e

        if payload.get("type") != expected_type:
            raise ValueError(f"Expected {expected_type} token")

        return TokenPayload(
            user_id=uuid.UUID(payload["sub"]),
            email=payload["email"],
            exp=datetime.fromtimestamp(payload["exp"], tz=timezone.utc),
        )

    async def blacklist_token(self, token: str) -> None:
        try:
            payload = jwt.decode(
                token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm]
            )
            exp = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
            ttl = int((exp - datetime.now(timezone.utc)).total_seconds())
            if ttl > 0:
                await self.redis.set(
                    f"{self.BLACKLIST_PREFIX}{token}", "1", ex=ttl
                )
        except JWTError:
            pass  # Token already invalid, no need to blacklist

    async def is_blacklisted(self, token: str) -> bool:
        return await self.redis.exists(f"{self.BLACKLIST_PREFIX}{token}") > 0
