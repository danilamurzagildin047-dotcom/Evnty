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

    # JWT
    jwt_secret_key: str = "changeme_jwt_secret_key_min_32_chars"
    jwt_algorithm: str = "HS256"

    # S3
    s3_endpoint_url: str = "http://minio:9000"
    s3_access_key: str = "minioadmin"
    s3_secret_key: str = "minioadmin"
    s3_bucket_name: str = "eventlist"
    s3_public_url: str = "http://localhost:9000"

    # YooKassa
    yookassa_shop_id: str = ""
    yookassa_secret_key: str = ""
    yookassa_return_url: str = "http://localhost:3000/order/{order_id}/status"
    yookassa_mock: bool = False
    yookassa_mock_base_url: str = "http://localhost"

    # RabbitMQ
    rabbitmq_host: str = "rabbitmq"
    rabbitmq_port: int = 5672
    rabbitmq_user: str = "eventlist"
    rabbitmq_password: str = "changeme_rabbitmq_password"
    rabbitmq_exchange: str = "eventlist"

    # Inter-service
    event_service_url: str = "http://event-service:8004/api/events"
    auth_service_url: str = "http://auth-service:8001/api/auth"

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

    @property
    def rabbitmq_url(self) -> str:
        return (
            f"amqp://{self.rabbitmq_user}:{self.rabbitmq_password}"
            f"@{self.rabbitmq_host}:{self.rabbitmq_port}/"
        )


settings = Settings()
