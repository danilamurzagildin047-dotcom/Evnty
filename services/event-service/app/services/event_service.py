import hashlib
import json
import uuid

from fastapi import HTTPException
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.event import Event
from app.models.category import Category
from app.repositories.event_repository import EventRepository
from app.repositories.category_repository import CategoryRepository
from app.schemas.event import (
    CategoryCreate,
    CategoryUpdate,
    EventCreate,
    EventListResponse,
    EventResponse,
    EventUpdate,
    ClusterItem,
    ClusterResponse,
)

CACHE_PREFIX = "events:"
CACHE_TTL = 60  # 1 минута
CLUSTER_CACHE_PREFIX = "clusters:"
CLUSTER_CACHE_TTL = 300  # 5 минут


class EventService:
    def __init__(self, db: AsyncSession, redis: Redis):
        self.event_repo = EventRepository(db)
        self.category_repo = CategoryRepository(db)
        self.redis = redis

    # --- Events ---

    async def create_event(self, tenant_id: uuid.UUID, data: EventCreate) -> Event:
        event = await self.event_repo.create(tenant_id, data)
        await self._invalidate_event_cache(tenant_id)
        return event

    async def get_event(self, event_id: uuid.UUID, tenant_id: uuid.UUID | None = None) -> Event:
        event = await self.event_repo.get_by_id(event_id)
        if not event:
            raise HTTPException(404, "Событие не найдено")
        if tenant_id and event.tenant_id != tenant_id:
            raise HTTPException(404, "Событие не найдено")
        return event

    async def get_event_response(self, event_id: uuid.UUID, tenant_id: uuid.UUID | None = None) -> EventResponse:
        event = await self.get_event(event_id, tenant_id)
        er = EventResponse.model_validate(event)
        price_map = await self.event_repo.get_price_range([event.id])
        prices = price_map.get(event.id)
        er.price_min = prices[0] if prices else None
        er.price_max = prices[1] if prices else None
        return er

    async def list_events(
        self,
        *,
        tenant_id: uuid.UUID | None = None,
        category_id: uuid.UUID | None = None,
        city: str | None = None,
        date_from: str | None = None,
        date_to: str | None = None,
        price_from: float | None = None,
        price_to: float | None = None,
        lat: float | None = None,
        lon: float | None = None,
        radius: float | None = None,
        bbox: str | None = None,
        search: str | None = None,
        sort: str = "date_asc",
        page: int = 1,
        per_page: int = 20,
        event_ids: list[uuid.UUID] | None = None,
    ) -> EventListResponse:
        cache_key = self._list_cache_key(
            tenant_id=tenant_id, category_id=category_id, city=city,
            date_from=date_from, date_to=date_to, price_from=price_from, price_to=price_to,
            lat=lat, lon=lon,
            radius=radius, bbox=bbox, search=search, sort=sort,
            page=page, per_page=per_page,
            event_ids=[str(eid) for eid in event_ids] if event_ids else None,
        )
        cached = await self.redis.get(cache_key)
        if cached:
            return EventListResponse.model_validate_json(cached)

        events, total = await self.event_repo.list_events(
            tenant_id=tenant_id, category_id=category_id, city=city,
            date_from=date_from, date_to=date_to, price_from=price_from, price_to=price_to,
            lat=lat, lon=lon,
            radius=radius, bbox=bbox, search=search, sort=sort,
            page=page, per_page=per_page,
            event_ids=event_ids,
        )

        # Enrich with prices from ticket_categories
        price_map = await self.event_repo.get_price_range([e.id for e in events])

        response_items = []
        for e in events:
            er = EventResponse.model_validate(e)
            prices = price_map.get(e.id)
            er.price_min = prices[0] if prices else None
            er.price_max = prices[1] if prices else None
            response_items.append(er)

        response = EventListResponse(
            items=response_items,
            total=total,
            page=page,
            per_page=per_page,
        )

        await self.redis.set(cache_key, response.model_dump_json(), ex=CACHE_TTL)
        return response

    async def update_event(
        self, tenant_id: uuid.UUID, event_id: uuid.UUID, data: EventUpdate
    ) -> Event:
        event = await self.get_event(event_id, tenant_id)
        event = await self.event_repo.update(event, data)
        await self._invalidate_event_cache(tenant_id)
        return event

    async def delete_event(self, tenant_id: uuid.UUID, event_id: uuid.UUID) -> None:
        event = await self.get_event(event_id, tenant_id)
        await self.event_repo.delete(event)
        await self._invalidate_event_cache(tenant_id)

    async def update_image(
        self, tenant_id: uuid.UUID, event_id: uuid.UUID, image_url: str
    ) -> Event:
        event = await self.get_event(event_id, tenant_id)
        event = await self.event_repo.update_image(event, image_url)
        await self._invalidate_event_cache(tenant_id)
        return event

    async def get_clusters(
        self,
        tenant_id: uuid.UUID | None = None,
        bbox: str | None = None,
        zoom: int = 10,
        event_ids: list[uuid.UUID] | None = None,
    ) -> ClusterResponse:
        num_clusters = _zoom_to_clusters(zoom)
        cache_key = f"{CLUSTER_CACHE_PREFIX}{tenant_id}:{bbox}:{zoom}"

        cached = await self.redis.get(cache_key)
        if cached:
            return ClusterResponse.model_validate_json(cached)

        rows = await self.event_repo.get_clusters(
            tenant_id=tenant_id, bbox=bbox, num_clusters=num_clusters, event_ids=event_ids,
        )
        clusters = [ClusterItem(**row) for row in rows]
        response = ClusterResponse(clusters=clusters)

        await self.redis.set(cache_key, response.model_dump_json(), ex=CLUSTER_CACHE_TTL)
        return response

    # --- Categories ---

    async def create_category(self, tenant_id: uuid.UUID, data: CategoryCreate) -> Category:
        return await self.category_repo.create(tenant_id, data)

    async def list_categories(self, tenant_id: uuid.UUID) -> list[Category]:
        return await self.category_repo.list_by_tenant(tenant_id)

    async def update_category(
        self, tenant_id: uuid.UUID, category_id: uuid.UUID, data: CategoryUpdate
    ) -> Category:
        category = await self.category_repo.get_by_id(category_id)
        if not category or category.tenant_id != tenant_id:
            raise HTTPException(404, "Категория не найдена")
        return await self.category_repo.update(category, data)

    async def delete_category(self, tenant_id: uuid.UUID, category_id: uuid.UUID) -> None:
        category = await self.category_repo.get_by_id(category_id)
        if not category or category.tenant_id != tenant_id:
            raise HTTPException(404, "Категория не найдена")
        await self.category_repo.delete(category)

    # --- Cache ---

    async def _invalidate_event_cache(self, tenant_id: uuid.UUID) -> None:
        for prefix in (CACHE_PREFIX, CLUSTER_CACHE_PREFIX):
            cursor = 0
            while True:
                cursor, keys = await self.redis.scan(
                    cursor, match=f"{prefix}*{tenant_id}*", count=100
                )
                if keys:
                    await self.redis.delete(*keys)
                if cursor == 0:
                    break

    @staticmethod
    def _list_cache_key(**kwargs) -> str:
        raw = json.dumps(kwargs, sort_keys=True, default=str)
        h = hashlib.md5(raw.encode()).hexdigest()[:12]
        tenant_id = kwargs.get("tenant_id", "all")
        return f"{CACHE_PREFIX}{tenant_id}:{h}"


def _zoom_to_clusters(zoom: int) -> int:
    if zoom >= 16:
        return 50
    if zoom >= 14:
        return 40
    if zoom >= 12:
        return 30
    if zoom >= 10:
        return 20
    return 10
