# Copilot Instructions — EventList Platform

## Project Overview

EventList — SaaS-платформа для организаторов мероприятий на микросервисной архитектуре.
Платформа позволяет создавать мероприятия, размещать их на интерактивной карте Yandex Maps,
встраивать виджет с картой на сторонние сайты, создавать сайты-визитки с собственным
поддоменом (`*.eventlist.ru`), продавать билеты через ЮKassa и импортировать мероприятия из CSV.

---

## Architecture
Check the [architecture.svg](../docs/architecture.svg) file for a visual representation of the system architecture

### Микросервисы (8 штук, Python FastAPI)

| Service              | Port  | Responsibility                                                        |
| -------------------- | ----- | --------------------------------------------------------------------- |
| auth-service         | :8001 | JWT access/refresh, OAuth2, регистрация/вход, API Key генерация       |
| tenant-service       | :8002 | CRUD организаций, поддомены, тарифы, allowed domains                  |
| event-service        | :8003 | CRUD мероприятий, PostGIS геозапросы, кластеризация, фильтрация       |
| page-service         | :8004 | Конфиг визитки, секции (hero/about/events/contacts), SEO, темы        |
| widget-service       | :8005 | Генерация widget.js, API Key валидация, Origin проверка, Shadow DOM   |
| ticket-service       | :8006 | Билеты, заказы, ЮKassa интеграция, QR-коды                           |
| import-service       | :8007 | CSV парсинг, валидация, batch-создание событий                        |
| notification-service | :8008 | RabbitMQ consumer, email отправка по HTML-шаблонам                    |

### Infrastructure

| Component        | Port        | Purpose                                           |
| ---------------- | ----------- | ------------------------------------------------- |
| Traefik          | 80,443,8080 | Reverse proxy, wildcard routing, rate limit, CORS  |
| PostgreSQL       | 5432        | PostGIS, multi-tenant schema, Row Level Security   |
| Redis            | 6379        | API cache, rate limits, JWT blacklist, sessions     |
| RabbitMQ         | 5672,15672  | Async messaging (ticket.purchased, csv.imported)   |
| Prometheus       | 9090        | Metrics collection                                 |
| Grafana          | 3003        | Dashboards                                         |
| Frontend (nginx) | 3000        | React SPA static server                            |

### Frontend — React SPA (Code Splitting by domain)

| App            | URL                | Description                                    |
| -------------- | ------------------ | ---------------------------------------------- |
| Landing Page   | eventlist.ru       | О сервисе, тарифы, регистрация                 |
| Admin Panel    | app.eventlist.ru   | Управление организацией, событиями, виджетом   |
| Visitka        | *.eventlist.ru     | Публичный сайт организатора с картой           |

---

## Tech Stack

### Backend (each microservice)

- **Language:** Python 3.12
- **Framework:** FastAPI (latest)
- **ORM:** SQLAlchemy 2.0 (async, asyncpg driver)
- **Migrations:** Alembic
- **Validation:** Pydantic v2
- **Auth:** python-jose (JWT), passlib[bcrypt]
- **HTTP client:** httpx (inter-service communication)
- **Cache:** redis (aioredis)
- **Queue:** aio-pika (RabbitMQ)
- **S3:** aiobotocore (Yandex Object Storage)
- **Metrics:** prometheus-fastapi-instrumentator
- **Testing:** pytest, pytest-asyncio, httpx (TestClient)

### Frontend

- **Language:** TypeScript (strict mode)
- **Framework:** React 18
- **Build:** Vite
- **Styling:** Tailwind CSS
- **State:** Zustand
- **Data fetching:** @tanstack/react-query
- **Forms:** react-hook-form + zod
- **Maps:** @yandex/ymaps3 (Yandex Maps API v3)
- **Routing:** react-router-dom v6

---

## Project Structure

```
eventlist/
├── docker-compose.yml
├── docker-compose.dev.yml
├── .env / .env.example
├── Makefile
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   ├── vite.config.ts
│   ├── tsconfig.json
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── router/index.tsx
│       ├── api/          # axios instances per service
│       ├── stores/        # zustand stores
│       ├── hooks/         # custom hooks
│       ├── components/
│       │   ├── ui/        # Button, Input, Modal, Card, Table, Loader
│       │   ├── layout/    # Header, Footer, Sidebar, Layout
│       │   ├── map/       # YandexMap, MapMarker, MarkerCluster, MapFilters
│       │   ├── events/    # EventCard, EventList, EventForm, EventFilters
│       │   └── tickets/   # TicketCard, TicketForm, TicketQR
│       ├── pages/
│       │   ├── landing/   # LandingPage, Hero, Features, Pricing
│       │   ├── admin/     # Dashboard, Events, Tickets, Widget, Visitka, Import, Settings
│       │   ├── visitka/   # VisitkaPage, Hero, About, Events, Contacts
│       │   └── auth/      # Login, Register, ForgotPassword
│       ├── types/         # TypeScript interfaces
│       ├── utils/         # formatDate, formatPrice, validators
│       └── styles/        # globals.css, variables.css
├── services/
│   ├── auth-service/
│   ├── tenant-service/
│   ├── event-service/
│   ├── page-service/
│   ├── widget-service/
│   ├── ticket-service/
│   ├── import-service/
│   └── notification-service/
│       # Each service follows the same structure:
│       # ├── Dockerfile
│       # ├── pyproject.toml
│       # ├── alembic.ini
│       # ├── alembic/
│       # │   ├── env.py
│       # │   └── versions/
│       # ├── app/
│       # │   ├── __init__.py
│       # │   ├── main.py          # FastAPI app creation
│       # │   ├── config.py        # pydantic BaseSettings
│       # │   ├── dependencies.py  # get_db, get_redis, get_current_user
│       # │   ├── models/          # SQLAlchemy models
│       # │   ├── schemas/         # Pydantic schemas
│       # │   ├── routers/         # API endpoints
│       # │   ├── services/        # Business logic
│       # │   ├── repositories/    # Database queries
│       # │   ├── middleware/      # Custom middleware
│       # │   └── utils/           # Helpers
│       # └── tests/
│       #     ├── conftest.py
│       #     └── test_*.py
├── infrastructure/
│   ├── traefik/
│   ├── postgresql/
│   ├── prometheus/
│   ├── grafana/
│   └── rabbitmq/
└── docs/
    ├── architecture.drawio
    ├── api/
    └── database/
```

---

## Coding Conventions

### Python (Backend)

```python
# Use async everywhere
async def get_events(filters: EventFilters, db: AsyncSession) -> list[Event]:
    ...

# Pydantic v2 models for all schemas
class EventCreate(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    title: str = Field(..., min_length=1, max_length=200)
    description: str | None = None
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    start_date: datetime
    end_date: datetime | None = None

# SQLAlchemy 2.0 style models
class Event(Base):
    __tablename__ = "events"
    __table_args__ = {"schema": "events"}

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    tenant_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("tenants.organizations.id"), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    location: Mapped[Any] = mapped_column(Geometry("POINT", srid=4326), nullable=False)
    created_at: Mapped[datetime] = mapped_column(default=func.now())

# FastAPI routers with proper typing
@router.post("/events", response_model=EventResponse, status_code=201)
async def create_event(
    data: EventCreate,
    current_user: User = Depends(get_current_user),
    service: EventService = Depends(get_event_service),
) -> EventResponse:
    return await service.create(data, current_user.tenant_id)

# Repository pattern for database access
class EventRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, event: Event) -> Event:
        self.db.add(event)
        await self.db.commit()
        await self.db.refresh(event)
        return event

    async def get_by_id(self, event_id: uuid.UUID) -> Event | None:
        stmt = select(Event).where(Event.id == event_id)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

# Service layer for business logic
class EventService:
    def __init__(self, repo: EventRepository, redis: Redis, s3: S3Client):
        self.repo = repo
        self.redis = redis
        self.s3 = s3

    async def create(self, data: EventCreate, tenant_id: uuid.UUID) -> Event:
        event = Event(
            tenant_id=tenant_id,
            title=data.title,
            location=f"SRID=4326;POINT({data.longitude} {data.latitude})",
            **data.model_dump(exclude={"latitude", "longitude"}),
        )
        event = await self.repo.create(event)
        await self._invalidate_cache(tenant_id)
        return event

# Config via pydantic BaseSettings
class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")
    postgres_host: str = "postgresql"
    postgres_port: int = 5432
    postgres_user: str = "eventlist"
    postgres_password: str
    postgres_db: str = "eventlist"
    redis_host: str = "redis"
    redis_port: int = 6379
    jwt_secret_key: str
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 30

# Dependencies
async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with async_session() as session:
        yield session

async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    payload = jwt_service.verify_token(token)
    user = await user_repo.get_by_id(payload.user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return user
```

### TypeScript (Frontend)

```typescript
// Use functional components with TypeScript
interface EventCardProps {
  event: Event;
  onClick: (id: string) => void;
}

const EventCard: React.FC<EventCardProps> = ({ event, onClick }) => {
  return (
    <div
      className="rounded-lg border p-4 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
      onClick={() => onClick(event.id)}
    >
      <h3 className="text-lg font-semibold">{event.title}</h3>
      <p className="text-sm text-gray-500">{formatDate(event.start_date)}</p>
      <p className="text-sm">{event.address}, {event.city}</p>
      {event.price_min && (
        <p className="mt-2 font-medium">от {formatPrice(event.price_min)} ₽</p>
      )}
    </div>
  );
};

// Zustand store
interface AuthState {
  user: User | null;
  tokens: TokenPair | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<void>;
}

const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  tokens: null,
  isAuthenticated: false,
  login: async (email, password) => {
    const response = await authApi.login({ email, password });
    set({
      tokens: response.data,
      isAuthenticated: true,
    });
  },
  logout: () => {
    set({ user: null, tokens: null, isAuthenticated: false });
    localStorage.removeItem("tokens");
  },
  refreshToken: async () => {
    const { tokens } = get();
    if (!tokens?.refresh_token) return;
    const response = await authApi.refresh(tokens.refresh_token);
    set({ tokens: response.data });
  },
}));

// React Query for data fetching
const useEvents = (filters: EventFilters) => {
  return useQuery({
    queryKey: ["events", filters],
    queryFn: () => eventApi.getEvents(filters),
    staleTime: 60_000, // 1 minute
  });
};

// Axios API client
const apiClient = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
});

apiClient.interceptors.request.use((config) => {
  const tokens = useAuthStore.getState().tokens;
  if (tokens?.access_token) {
    config.headers.Authorization = `Bearer ${tokens.access_token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      try {
        await useAuthStore.getState().refreshToken();
        return apiClient(error.config);
      } catch {
        useAuthStore.getState().logout();
      }
    }
    return Promise.reject(error);
  }
);

// Zod validation schemas
const eventCreateSchema = z.object({
  title: z.string().min(1, "Название обязательно").max(200),
  description: z.string().optional(),
  category_id: z.string().uuid().optional(),
  address: z.string().min(1, "Адрес обязателен"),
  city: z.string().min(1, "Город обязателен"),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  start_date: z.string().datetime(),
  end_date: z.string().datetime().optional(),
  price_min: z.number().min(0).optional(),
  price_max: z.number().min(0).optional(),
});

type EventCreateForm = z.infer<typeof eventCreateSchema>;

// TypeScript types (match Pydantic schemas)
interface Event {
  id: string;
  tenant_id: string;
  title: string;
  description?: string;
  category_id?: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  start_date: string;
  end_date?: string;
  price_min?: number;
  price_max?: number;
  image_url?: string;
  is_published: boolean;
  created_at: string;
}

interface EventFilters {
  category_id?: string;
  city?: string;
  date_from?: string;
  date_to?: string;
  lat?: number;
  lon?: number;
  radius?: number;
  bbox?: string;
  search?: string;
  sort?: "date_asc" | "date_desc" | "distance" | "price";
  page?: number;
  per_page?: number;
  tenant_id?: string;
}
```

### SQL / Database

```sql
-- Multi-schema approach
CREATE SCHEMA auth;
CREATE SCHEMA tenants;
CREATE SCHEMA events;
CREATE SCHEMA pages;
CREATE SCHEMA tickets;

-- PostGIS
CREATE EXTENSION IF NOT EXISTS postgis;

-- Events table with PostGIS geometry
CREATE TABLE events.events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants.organizations(id),
    title VARCHAR(200) NOT NULL,
    description TEXT,
    address VARCHAR(500) NOT NULL,
    city VARCHAR(100) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    location GEOMETRY(Point, 4326) NOT NULL,
    start_date TIMESTAMP NOT NULL,
    end_date TIMESTAMP,
    price_min DECIMAL(10,2),
    price_max DECIMAL(10,2),
    image_url TEXT,
    is_published BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Spatial index for geo queries
CREATE INDEX idx_events_location ON events.events USING GIST(location);
CREATE INDEX idx_events_tenant_id ON events.events(tenant_id);
CREATE INDEX idx_events_start_date ON events.events(start_date);

-- Geo query: search within radius (meters)
SELECT * FROM events.events
WHERE ST_DWithin(
    location,
    ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography,
    :radius_meters
)
AND tenant_id = :tenant_id
AND is_published = true
ORDER BY start_date;

-- Geo query: search within bounding box
SELECT * FROM events.events
WHERE ST_Within(
    location,
    ST_MakeEnvelope(:lon1, :lat1, :lon2, :lat2, 4326)
);

-- Clustering markers
SELECT
    ST_X(ST_Centroid(ST_Collect(location))) as center_lon,
    ST_Y(ST_Centroid(ST_Collect(location))) as center_lat,
    COUNT(*) as count,
    ST_ClusterKMeans(location, :num_clusters) OVER() as cluster_id
FROM events.events
WHERE is_published = true
GROUP BY cluster_id;

-- Pages table with JSONB sections
CREATE TABLE pages.visitka_pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants.organizations(id),
    meta_title VARCHAR(60),
    meta_description VARCHAR(160),
    theme VARCHAR(50) DEFAULT 'default',
    primary_color VARCHAR(7) DEFAULT '#3498db',
    is_published BOOLEAN DEFAULT false,
    sections JSONB DEFAULT '[]',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

---

## Inter-Service Communication

```python
# All inter-service calls use httpx async client
# Services communicate via Docker internal network

# Example: Widget Service → Tenant Service
import httpx

class TenantClient:
    def __init__(self):
        self.base_url = "http://tenant-service:8002"

    async def get_tenant_by_subdomain(self, subdomain: str) -> dict | None:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.base_url}/api/tenants/by-subdomain/{subdomain}"
            )
            if response.status_code == 404:
                return None
            response.raise_for_status()
            return response.json()

# Example: Ticket Service → RabbitMQ
import aio_pika

async def publish_ticket_purchased(order_id: str, customer_email: str, event_title: str):
    connection = await aio_pika.connect_robust("amqp://eventlist:password@rabbitmq:5672/")
    async with connection:
        channel = await connection.channel()
        await channel.default_exchange.publish(
            aio_pika.Message(
                body=json.dumps({
                    "order_id": order_id,
                    "customer_email": customer_email,
                    "event_title": event_title,
                }).encode()
            ),
            routing_key="ticket.purchased",
        )
```

---

## Docker Configuration

```yaml
# docker-compose.dev.yml structure
services:
  traefik:
    image: traefik:v3.0
    ports: ["80:80", "443:443", "8080:8080"]
    labels:
      - traefik.http.routers.api.rule=Host(`traefik.localhost`)

  frontend:
    build: ./frontend
    labels:
      - traefik.http.routers.frontend.rule=Host(`app.localhost`) || Host(`localhost`)

  auth-service:
    build: ./services/auth-service
    labels:
      - traefik.http.routers.auth.rule=PathPrefix(`/api/auth`)

  # ... same pattern for all services

  postgresql:
    image: postgis/postgis:16-3.4
    environment:
      POSTGRES_USER: eventlist
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: eventlist
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./infrastructure/postgresql/init.sql:/docker-entrypoint-initdb.d/init.sql

  redis:
    image: redis:7-alpine

  rabbitmq:
    image: rabbitmq:3.13-management
```

---

## API Design Patterns

```
# All APIs follow RESTful conventions:

# Auth
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/refresh
POST   /api/auth/logout
GET    /api/auth/me

# Tenants
POST   /api/tenants
GET    /api/tenants/my
PUT    /api/tenants/my
GET    /api/tenants/by-subdomain/{subdomain}

# Events
POST   /api/events
GET    /api/events?category_id=...&city=...&lat=...&lon=...&radius=...
GET    /api/events/{id}
PUT    /api/events/{id}
DELETE /api/events/{id}
GET    /api/events/clusters?bbox=...&zoom=...

# Pages
GET    /api/pages/my
PUT    /api/pages/my
GET    /api/pages/by-subdomain/{subdomain}
POST   /api/pages/my/sections
PUT    /api/pages/my/sections/{id}
DELETE /api/pages/my/sections/{id}

# Widget
GET    /api/widget/widget.js?key={api_key}
GET    /api/widget/init
GET    /api/widget/events
GET    /api/widget/config

# Tickets
POST   /api/tickets/orders
GET    /api/tickets/orders/{id}
POST   /api/tickets/orders/webhook
POST   /api/tickets/verify/{qr_code}

# Import
POST   /api/import/csv
GET    /api/import/template
GET    /api/import/history

# Standard response format:
{
  "data": { ... },
  "meta": {
    "page": 1,
    "per_page": 20,
    "total": 100,
    "total_pages": 5
  }
}

# Standard error format:
{
  "detail": "Event not found",
  "status_code": 404,
  "error_code": "EVENT_NOT_FOUND"
}
```

---

## Key Business Rules

1. **Multi-tenancy:** Every entity belongs to a tenant (organization). All queries MUST filter by `tenant_id`.
2. **Row Level Security:** The `tenant_id` is extracted from the JWT token. Users can only access their own organization's data.
3. **Widget security:** Widget API requests are authenticated via API Key (not JWT). The Origin header MUST match `allowed_domains`.
4. **Visitka routing:** The subdomain in `*.eventlist.ru` determines which tenant's page to show. Subdomains must be unique, lowercase, alphanumeric with hyphens.
5. **Plan limits:** Free plan: 10 events, 1 widget. Basic: 100 events, 5 widgets. Pro: unlimited.
6. **PostGIS:** All geo queries use SRID 4326 (WGS 84). Coordinates are stored as `GEOMETRY(Point, 4326)`. Distance calculations use `::geography` cast for meter-based distances.
7. **Async messaging:** Ticket purchases and CSV imports trigger emails via RabbitMQ. The Notification Service consumes messages and sends emails asynchronously.
8. **Cache invalidation:** Redis caches are invalidated on every create/update/delete operation for the affected tenant.

---

## File Naming

- **Python:** snake_case for files, classes use PascalCase → `event_service.py`, `class EventService`
- **TypeScript:** PascalCase for components → `EventCard.tsx`, camelCase for utils → `formatDate.ts`
- **CSS:** Tailwind utility classes preferred. Custom CSS only in `globals.css`
- **SQL migrations:** Auto-generated by Alembic. Message format: `"create events table"`, `"add location column"`

---

## Testing

```python
# pytest + httpx for API tests
# conftest.py provides test fixtures

@pytest.fixture
async def client():
    async with AsyncClient(app=app, base_url="http://test") as client:
        yield client

@pytest.fixture
async def auth_headers(client):
    await client.post("/api/auth/register", json={
        "email": "test@example.com",
        "password": "TestPassword123",
        "first_name": "Test",
        "last_name": "User",
    })
    response = await client.post("/api/auth/login", json={
        "email": "test@example.com",
        "password": "TestPassword123",
    })
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}

async def test_create_event(client, auth_headers):
    response = await client.post(
        "/api/events",
        json={
            "title": "Test Event",
            "address": "Test Address",
            "city": "Moscow",
            "latitude": 55.7558,
            "longitude": 37.6173,
            "start_date": "2026-06-01T10:00:00",
        },
        headers=auth_headers,
    )
    assert response.status_code == 201
    assert response.json()["title"] == "Test Event"
```

---

## Common Patterns to Follow

1. **Always use async/await** — no synchronous database calls
2. **Always validate input** — Pydantic schemas for requests, Zod for forms
3. **Always handle errors** — HTTPException with proper status codes and error_code
4. **Always add tenant_id filter** — never return data from other tenants
5. **Always cache expensive queries** — Redis with TTL and proper invalidation
6. **Always use TypeScript strict mode** — no `any` types
7. **Always write API docs** — FastAPI auto-generates Swagger, but add descriptions
8. **Always use environment variables** — no hardcoded secrets, URLs, or credentials
9. **Always use Docker internal network** — services communicate via service names, not localhost
10. **Always use Alembic** — no manual SQL schema changes