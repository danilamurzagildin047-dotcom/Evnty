from fastapi import APIRouter, Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_db, get_redis
from app.middleware.auth import get_auth_service, get_current_user
from app.models.user import User
from app.schemas.token import TokenPair
from app.schemas.user import UserCreate, UserLogin, UserResponse, UserUpdate, YooKassaSettingsUpdate, YooKassaSettingsResponse, YooKassaVerifyRequest, YooKassaVerifyResponse
from app.services.auth_service import AuthService

router = APIRouter(tags=["auth"])
security = HTTPBearer()


@router.post("/register", response_model=UserResponse, status_code=201)
async def register(
    data: UserCreate,
    auth_service: AuthService = Depends(get_auth_service),
):
    user = await auth_service.register(data)
    return user


@router.post("/login", response_model=TokenPair)
async def login(
    data: UserLogin,
    auth_service: AuthService = Depends(get_auth_service),
):
    return await auth_service.login(data.email, data.password)


@router.post("/refresh", response_model=TokenPair)
async def refresh(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    auth_service: AuthService = Depends(get_auth_service),
):
    return await auth_service.refresh(credentials.credentials)


@router.post("/logout", status_code=204)
async def logout(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    session: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    auth_service = AuthService(session, redis)
    # For logout we blacklist the access token; refresh token comes in body
    await auth_service.jwt_service.blacklist_token(credentials.credentials)


@router.get("/me", response_model=UserResponse)
async def me(
    current_user: User = Depends(get_current_user),
):
    return current_user


@router.put("/me", response_model=UserResponse)
async def update_me(
    data: UserUpdate,
    current_user: User = Depends(get_current_user),
    auth_service: AuthService = Depends(get_auth_service),
):
    return await auth_service.update_profile(current_user.id, data)


@router.put("/me/yookassa", response_model=YooKassaSettingsResponse)
async def update_yookassa(
    data: YooKassaSettingsUpdate,
    current_user: User = Depends(get_current_user),
    auth_service: AuthService = Depends(get_auth_service),
):
    user = await auth_service.update_yookassa(current_user.id, data)
    return YooKassaSettingsResponse(
        yookassa_shop_id=user.yookassa_shop_id,
        yookassa_configured=bool(user.yookassa_shop_id and user.yookassa_secret_key),
    )


@router.get("/me/yookassa", response_model=YooKassaSettingsResponse)
async def get_yookassa(
    current_user: User = Depends(get_current_user),
):
    return YooKassaSettingsResponse(
        yookassa_shop_id=current_user.yookassa_shop_id,
        yookassa_configured=bool(
            current_user.yookassa_shop_id and current_user.yookassa_secret_key
        ),
    )


@router.post("/me/yookassa/verify", response_model=YooKassaVerifyResponse)
async def verify_yookassa(
    data: YooKassaVerifyRequest,
    current_user: User = Depends(get_current_user),
):
    import httpx

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                "https://api.yookassa.ru/v3/me",
                auth=(data.yookassa_shop_id, data.yookassa_secret_key),
            )
    except httpx.TimeoutException:
        return YooKassaVerifyResponse(valid=False, detail="Превышено время ожидания ответа от YooKassa")
    except httpx.RequestError:
        return YooKassaVerifyResponse(valid=False, detail="Не удалось подключиться к YooKassa")

    if resp.status_code == 200:
        body = resp.json()
        return YooKassaVerifyResponse(
            valid=True,
            account_id=str(body.get("account_id", "")),
            account_type=body.get("entity_type"),
            test=body.get("test"),
        )
    elif resp.status_code == 401:
        return YooKassaVerifyResponse(valid=False, detail="Неверный Shop ID или секретный ключ")
    else:
        return YooKassaVerifyResponse(valid=False, detail=f"YooKassa вернула ошибку: {resp.status_code}")


# ── Внутренний эндпоинт для межсервисного взаимодействия ──────────────────────
# Доступен только внутри Docker-сети (не через Traefik/публичный API)
@router.get("/internal/users/{user_id}/yookassa")
async def get_user_yookassa_internal(
    user_id: str,
    auth_service: AuthService = Depends(get_auth_service),
):
    import uuid as _uuid
    creds = await auth_service.get_yookassa_creds(_uuid.UUID(user_id))
    if not creds:
        return {"shop_id": None, "secret_key": None}
    return {"shop_id": creds[0], "secret_key": creds[1]}
