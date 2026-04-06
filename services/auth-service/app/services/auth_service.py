import uuid

from fastapi import HTTPException, status
from passlib.context import CryptContext
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.token import TokenPair
from app.schemas.user import UserCreate, UserUpdate, YooKassaSettingsUpdate
from app.services.jwt_service import JWTService
from app.services.rabbitmq_service import RabbitMQService


pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


class AuthService:
    def __init__(self, session: AsyncSession, redis: Redis):
        self.user_repo = UserRepository(session)
        self.jwt_service = JWTService(redis)
        self.session = session

    async def register(self, data: UserCreate) -> User:
        existing = await self.user_repo.get_by_email(data.email)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="User with this email already exists",
            )

        password_hash = pwd_context.hash(data.password)
        user = await self.user_repo.create(
            email=data.email,
            password_hash=password_hash,
            first_name=data.first_name,
            last_name=data.last_name,
        )
        await self.session.commit()

        await RabbitMQService.publish_user_registered(
            {"email": user.email, "first_name": user.first_name}
        )

        return user

    async def login(self, email: str, password: str) -> TokenPair:
        user = await self.user_repo.get_by_email(email)
        if not user or not pwd_context.verify(password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )

        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is deactivated",
            )

        access_token = self.jwt_service.create_access_token(user.id, user.email)
        refresh_token = self.jwt_service.create_refresh_token(user.id, user.email)
        return TokenPair(access_token=access_token, refresh_token=refresh_token)

    async def refresh(self, refresh_token: str) -> TokenPair:
        if await self.jwt_service.is_blacklisted(refresh_token):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token has been revoked",
            )

        try:
            payload = self.jwt_service.verify_token(refresh_token, expected_type="refresh")
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired refresh token",
            )

        user = await self.user_repo.get_by_id(payload.user_id)
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found or inactive",
            )

        # Blacklist old refresh token (rotation)
        await self.jwt_service.blacklist_token(refresh_token)

        access_token = self.jwt_service.create_access_token(user.id, user.email)
        new_refresh_token = self.jwt_service.create_refresh_token(user.id, user.email)
        return TokenPair(access_token=access_token, refresh_token=new_refresh_token)

    async def logout(self, access_token: str, refresh_token: str) -> None:
        await self.jwt_service.blacklist_token(access_token)
        await self.jwt_service.blacklist_token(refresh_token)

    async def get_current_user(self, token: str) -> User:
        if await self.jwt_service.is_blacklisted(token):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token has been revoked",
            )

        try:
            payload = self.jwt_service.verify_token(token, expected_type="access")
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired token",
            )

        user = await self.user_repo.get_by_id(payload.user_id)
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found or inactive",
            )
        return user

    async def update_profile(
        self, user_id: uuid.UUID, data: UserUpdate
    ) -> User:
        update_data = data.model_dump(exclude_unset=True)
        if not update_data:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No fields to update",
            )

        user = await self.user_repo.update(user_id, **update_data)
        await self.session.commit()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found",
            )
        return user

    async def update_yookassa(
        self, user_id: uuid.UUID, data: YooKassaSettingsUpdate
    ) -> User:
        update_data = data.model_dump()
        user = await self.user_repo.update(user_id, **update_data)
        await self.session.commit()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found",
            )
        return user

    async def get_yookassa_creds(self, user_id: uuid.UUID) -> tuple[str, str] | None:
        user = await self.user_repo.get_by_id(user_id)
        if not user or not user.yookassa_shop_id or not user.yookassa_secret_key:
            return None
        return user.yookassa_shop_id, user.yookassa_secret_key
