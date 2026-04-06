import uuid

from sqlalchemy import Boolean, Column, MetaData, Numeric, Table, delete, func, select, text
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.event import Event
from app.schemas.event import EventCreate, EventUpdate

# Reference to tickets schema (cross-schema, same PostgreSQL instance)
_tickets_meta = MetaData(schema="tickets")
_ticket_cats = Table(
    "ticket_categories",
    _tickets_meta,
    Column("event_id", PGUUID(as_uuid=True)),
    Column("price", Numeric(10, 2)),
    Column("is_active", Boolean),
)


def _price_min_sq():
    """Correlated subquery: min price from ticket_categories for an event."""
    return (
        select(func.min(_ticket_cats.c.price))
        .where(_ticket_cats.c.event_id == Event.id)
        .where(_ticket_cats.c.is_active.is_(True))
        .correlate(Event)
        .scalar_subquery()
    )


class EventRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, tenant_id: uuid.UUID, data: EventCreate) -> Event:
        location = _make_point(data.latitude, data.longitude)
        event = Event(
            tenant_id=tenant_id,
            title=data.title,
            description=data.description,
            category_id=data.category_id,
            address=data.address,
            city=data.city,
            latitude=data.latitude,
            longitude=data.longitude,
            location=location,
            start_date=data.start_date,
            end_date=data.end_date,
            max_tickets=data.max_tickets,
        )
        self.db.add(event)
        await self.db.commit()
        await self.db.refresh(event)
        return event

    async def get_by_id(self, event_id: uuid.UUID) -> Event | None:
        result = await self.db.execute(
            select(Event)
            .options(selectinload(Event.category))
            .where(Event.id == event_id)
        )
        return result.scalar_one_or_none()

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
    ) -> tuple[list[Event], int]:
        query = select(Event).options(selectinload(Event.category))
        count_query = select(func.count(Event.id))

        # Filters
        if event_ids:
            query = query.where(Event.id.in_(event_ids))
            count_query = count_query.where(Event.id.in_(event_ids))
        if tenant_id:
            query = query.where(Event.tenant_id == tenant_id)
            count_query = count_query.where(Event.tenant_id == tenant_id)
        if category_id:
            query = query.where(Event.category_id == category_id)
            count_query = count_query.where(Event.category_id == category_id)
        if city:
            query = query.where(Event.city.ilike(f"%{city}%"))
            count_query = count_query.where(Event.city.ilike(f"%{city}%"))
        if date_from:
            query = query.where(Event.start_date >= date_from)
            count_query = count_query.where(Event.start_date >= date_from)
        if date_to:
            query = query.where(Event.start_date <= date_to)
            count_query = count_query.where(Event.start_date <= date_to)
        if search:
            query = query.where(Event.title.ilike(f"%{search}%"))
            count_query = count_query.where(Event.title.ilike(f"%{search}%"))
        if price_from is not None:
            query = query.where(_price_min_sq() >= price_from)
            count_query = count_query.where(_price_min_sq() >= price_from)
        if price_to is not None:
            query = query.where(_price_min_sq() <= price_to)
            count_query = count_query.where(_price_min_sq() <= price_to)

        # Geo: radius
        if lat is not None and lon is not None and radius is not None:
            point = func.ST_SetSRID(func.ST_MakePoint(lon, lat), 4326)
            geo_filter = func.ST_DWithin(
                Event.location,
                func.cast(point, text("geography")),
                radius,
            )
            query = query.where(geo_filter)
            count_query = count_query.where(geo_filter)

        # Geo: bbox (lon1,lat1,lon2,lat2)
        if bbox:
            parts = [float(p) for p in bbox.split(",")]
            if len(parts) == 4:
                lon1, lat1, lon2, lat2 = parts
                envelope = func.ST_MakeEnvelope(lon1, lat1, lon2, lat2, 4326)
                bbox_filter = func.ST_Within(Event.location, envelope)
                query = query.where(bbox_filter)
                count_query = count_query.where(bbox_filter)

        # Sorting
        if sort == "date_desc":
            query = query.order_by(Event.start_date.desc())
        elif sort == "title_asc":
            query = query.order_by(Event.title.asc())
        elif sort == "title_desc":
            query = query.order_by(Event.title.desc())
        elif sort == "price":
            query = query.order_by(_price_min_sq().asc().nullslast())
        elif sort == "price_desc":
            query = query.order_by(_price_min_sq().desc().nullsfirst())
        elif sort == "distance" and lat is not None and lon is not None:
            point = func.ST_SetSRID(func.ST_MakePoint(lon, lat), 4326)
            query = query.order_by(
                func.ST_Distance(Event.location, func.cast(point, text("geography")))
            )
        else:
            query = query.order_by(Event.start_date.asc())

        # Pagination
        offset = (page - 1) * per_page
        query = query.offset(offset).limit(per_page)

        total_result = await self.db.execute(count_query)
        total = total_result.scalar() or 0

        result = await self.db.execute(query)
        events = list(result.scalars().all())

        return events, total

    async def get_price_range(
        self, event_ids: list[uuid.UUID]
    ) -> dict[uuid.UUID, tuple[float | None, float | None]]:
        """Returns {event_id: (price_min, price_max)} from ticket_categories."""
        if not event_ids:
            return {}
        result = await self.db.execute(
            select(
                _ticket_cats.c.event_id,
                func.min(_ticket_cats.c.price).label("price_min"),
                func.max(_ticket_cats.c.price).label("price_max"),
            )
            .where(_ticket_cats.c.event_id.in_(event_ids))
            .where(_ticket_cats.c.is_active.is_(True))
            .group_by(_ticket_cats.c.event_id)
        )
        return {
            row.event_id: (float(row.price_min), float(row.price_max))
            for row in result.all()
        }

    async def update(self, event: Event, data: EventUpdate) -> Event:
        update_data = data.model_dump(exclude_unset=True)
        lat = update_data.pop("latitude", None)
        lon = update_data.pop("longitude", None)
        for key, value in update_data.items():
            setattr(event, key, value)
        if lat is not None:
            event.latitude = lat
        if lon is not None:
            event.longitude = lon
        if lat is not None or lon is not None:
            event.location = _make_point(
                lat if lat is not None else event.latitude,
                lon if lon is not None else event.longitude,
            )
        await self.db.commit()
        await self.db.refresh(event)
        return event

    async def delete(self, event: Event) -> None:
        await self.db.delete(event)
        await self.db.commit()

    async def update_image(self, event: Event, image_url: str) -> Event:
        event.image_url = image_url
        await self.db.commit()
        await self.db.refresh(event)
        return event

    async def get_clusters(
        self,
        *,
        tenant_id: uuid.UUID | None = None,
        bbox: str | None = None,
        num_clusters: int = 20,
        event_ids: list[uuid.UUID] | None = None,
    ) -> list[dict]:
        base_where = [Event.location.isnot(None)]
        if event_ids:
            base_where.append(Event.id.in_(event_ids))

        if tenant_id:
            base_where.append(Event.tenant_id == tenant_id)

        if bbox:
            parts = [float(p) for p in bbox.split(",")]
            if len(parts) == 4:
                lon1, lat1, lon2, lat2 = parts
                envelope = func.ST_MakeEnvelope(lon1, lat1, lon2, lat2, 4326)
                base_where.append(func.ST_Within(Event.location, envelope))

        # Count matching rows first to avoid ST_ClusterKMeans error when K > row count
        count_result = await self.db.execute(
            select(func.count()).select_from(Event).where(*base_where)
        )
        total = count_result.scalar() or 0
        if total == 0:
            return []

        k = min(num_clusters, total)

        query = select(
            func.ST_ClusterKMeans(Event.location, k).over().label("cluster_id"),
            Event.location,
        ).where(*base_where)

        subq = query.subquery()

        cluster_query = select(
            subq.c.cluster_id,
            func.count().label("count"),
            func.avg(func.ST_Y(func.ST_Centroid(subq.c.location))).label("center_lat"),
            func.avg(func.ST_X(func.ST_Centroid(subq.c.location))).label("center_lon"),
        ).group_by(subq.c.cluster_id)

        result = await self.db.execute(cluster_query)
        rows = result.all()
        return [
            {
                "cluster_id": row.cluster_id,
                "count": row.count,
                "center_lat": float(row.center_lat),
                "center_lon": float(row.center_lon),
            }
            for row in rows
        ]


def _make_point(lat: float | None, lon: float | None) -> str | None:
    if lat is not None and lon is not None:
        return f"SRID=4326;POINT({lon} {lat})"
    return None
