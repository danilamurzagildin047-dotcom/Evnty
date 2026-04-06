from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # PostgreSQL
    postgres_host: str = "postgresql"
    postgres_port: int = 5432
    postgres_user: str = "eventlist"
    postgres_password: str = "changeme_postgres_password"
    postgres_db: str = "eventlist"

    # Redis
    redis_host: str = "redis"
    redis_port: int = 6379

    # JWT (для верификации токенов)
    jwt_secret_key: str = "changeme_jwt_secret_key_min_32_chars"
    jwt_algorithm: str = "HS256"

    # Inter-service
    auth_service_url: str = "http://auth-service:8001/api/auth"
    event_service_url: str = "http://event-service:8004/api/events"

    # Widget public URL (для инъекции в widget.js)
    widget_public_url: str = "http://localhost/api/widgets"

    # Frontend URL (для ссылок на оплату из виджета)
    frontend_url: str = "http://localhost:3000"

    # Yandex Maps
    yandex_maps_api_key: str = ""

    # CORS
    cors_origins: list[str] = ["http://localhost:3000", "http://localhost"]

    @property
    def database_url(self) -> str:
        return (
            f"postgresql+asyncpg://{self.postgres_user}:{self.postgres_password}"
            f"@{self.postgres_host}:{self.postgres_port}/{self.postgres_db}"
        )

    @property
    def redis_url(self) -> str:
        return f"redis://{self.redis_host}:{self.redis_port}/0"


settings = Settings()
