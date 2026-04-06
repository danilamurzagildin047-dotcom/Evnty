from redis.asyncio import Redis


class RateLimiter:
    """Rate limiting per API key через Redis."""

    MAX_REQUESTS = 100  # req/sec
    WINDOW_SECONDS = 1

    def __init__(self, redis: Redis):
        self.redis = redis

    async def check(self, api_key: str) -> bool:
        """Возвращает True если запрос разрешён, False если лимит превышен."""
        cache_key = f"rate:{api_key}"
        current = await self.redis.incr(cache_key)
        if current == 1:
            await self.redis.expire(cache_key, self.WINDOW_SECONDS)
        return current <= self.MAX_REQUESTS
