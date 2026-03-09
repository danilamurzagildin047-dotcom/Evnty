# TODO — EventList Platform

## Обозначения

- ⬜ — Не начато
- 🔄 — В процессе
- ✅ — Готово
- 🔴 — Блокер
- 🟡 — Средний приоритет
- 🟢 — Низкий приоритет

---

## Фаза 0: Подготовка окружения

- ⬜ Настроить `.gitignore` (Python + Node.js + Docker)
- ⬜ Создать `README.md` с описанием проекта
- ⬜ Создать полную структуру папок проекта
- ⬜ Создать `.env.example` с переменными окружения
- ⬜ Создать `Makefile` (up, down, build, logs, migrate, shell)
- ⬜ Создать `copilot-instructions.md`
- ⬜ Настроить ветки: `main`, `develop`, `feature/*`
- ⬜ Первый коммит + push

---

## Фаза 1: Инфраструктура Docker

### 1.1 Docker Compose — базовые сервисы

- ⬜ Написать `docker-compose.dev.yml`:
  - ⬜ PostgreSQL + PostGIS контейнер (postgis/postgis:16-3.4)
  - ⬜ Redis контейнер (redis:7-alpine)
  - ⬜ RabbitMQ контейнер (rabbitmq:3.13-management)
  - ⬜ Traefik контейнер (traefik:v3.0)
  - ⬜ Volumes для persistence всех данных

### 1.2 Traefik

- ⬜ Написать `traefik.yml` (static config)
- ⬜ Настроить Dashboard на `localhost:8080`
- ⬜ Настроить wildcard routing для `*.localhost`
- ⬜ Настроить rate limiting middleware
- ⬜ Настроить CORS middleware

### 1.3 PostgreSQL

- ⬜ Написать `init.sql`:
  - ⬜ `CREATE SCHEMA auth;`
  - ⬜ `CREATE SCHEMA tenants;`
  - ⬜ `CREATE SCHEMA events;`
  - ⬜ `CREATE SCHEMA pages;`
  - ⬜ `CREATE SCHEMA tickets;`
  - ⬜ `CREATE EXTENSION IF NOT EXISTS postgis;`
- ⬜ Проверить подключение через DBeaver

### 1.4 Redis + RabbitMQ

- ⬜ Проверить подключение Redis через `redis-cli`
- ⬜ Провери��ь RabbitMQ Management UI на `localhost:15672`
- ⬜ Создать очереди: `ticket.purchased`, `csv.imported`, `user.registered`

### 1.5 Проверка

- ⬜ `make up` — всё запускается без ошибок
- ⬜ `make down` — всё останавливается
- ⬜ `make logs` — логи видны
- ⬜ Traefik Dashboard открывается

---

## Фаза 1.5: Шаблон микросервиса + Frontend scaffold

### 1.6 Шаблон микросервиса

- ⬜ Написать `Dockerfile` (multi-stage build)
- ⬜ Написать `pyproject.toml` с зависимостями:
  - ⬜ fastapi, uvicorn
  - ⬜ sqlalchemy[asyncio], asyncpg
  - ⬜ alembic
  - ⬜ pydantic, pydantic-settings
  - ⬜ python-jose[cryptography], passlib[bcrypt]
  - ⬜ redis, httpx
  - ⬜ prometheus-fastapi-instrumentator
- ⬜ Написать `app/main.py` — FastAPI app с CORS, metrics endpoint `/metrics`
- ⬜ Написать `app/config.py` — pydantic `BaseSettings`
- ⬜ Написать `app/dependencies.py` — `get_db`, `get_redis`
- ⬜ Добавить шаблон в `docker-compose.dev.yml`
- ⬜ Проверить `localhost:8001/docs` — Swagger открывается

### 1.7 Frontend scaffold

- ⬜ `npm create vite@latest frontend -- --template react-ts`
- ⬜ Установить зависимости:
  - ⬜ react-router-dom v6
  - ⬜ axios
  - ⬜ zustand
  - ⬜ tailwindcss + postcss + autoprefixer
  - ⬜ @tanstack/react-query
  - ⬜ react-hook-form + zod + @hookform/resolvers
- ⬜ Настроить Tailwind CSS (`tailwind.config.js`, `globals.css`)
- ⬜ Создать базовый роутинг в `App.tsx`:
  - ⬜ Определение домена: `eventlist.ru` → Landing
  - ⬜ `app.eventlist.ru` → Admin
  - ⬜ `*.eventlist.ru` → Visitka
  - ⬜ Для dev: `/landing`, `/admin`, `/visitka/:slug`
- ⬜ Создать Layout компоненты:
  - ⬜ `Header.tsx`
  - ⬜ `Footer.tsx`
  - ⬜ `Sidebar.tsx`
  - ⬜ `Layout.tsx`
- ⬜ Создать базовый API client (`api/client.ts`) — axios instance с baseURL `/api`
- ⬜ Написать `Dockerfile` + `nginx.conf` для Frontend
- ⬜ Добавить Frontend в `docker-compose.dev.yml`
- ⬜ Проверить `localhost:3000` — Frontend открывается
- ⬜ Проверить все роуты видны в Traefik Dashboard

---

## Фаза 2: Auth Service

### 2.1 Auth Service — Models

- ⬜ Модель `User`:
  - ⬜ id (UUID, PK)
  - ⬜ email (unique, indexed)
  - ⬜ password_hash
  - ⬜ first_name, last_name
  - ⬜ is_active, is_verified
  - ⬜ created_at, updated_at
- ⬜ Модель `Session`:
  - ⬜ id, user_id (FK)
  - ⬜ refresh_token (hashed)
  - ⬜ expires_at
  - ⬜ user_agent, ip_address
  - ⬜ created_at
- ⬜ Модель `APIKey`:
  - ⬜ id, user_id (FK), tenant_id (FK)
  - ⬜ key_hash
  - ⬜ name
  - ⬜ allowed_domains (ARRAY)
  - ⬜ is_active
  - ⬜ created_at

### 2.2 Auth Service — Schemas (Pydantic)

- ⬜ `UserCreate` (email, password, first_name, last_name)
- ⬜ `UserResponse` (id, email, first_name, last_name, created_at)
- ⬜ `UserLogin` (email, password)
- ⬜ `TokenPair` (access_token, refresh_token, token_type)
- ⬜ `TokenPayload` (user_id, email, exp)
- ⬜ `APIKeyCreate` (name, allowed_domains[])
- ⬜ `APIKeyResponse` (id, key, name, allowed_domains, created_at)

### 2.3 Auth Service — Repositories

- ⬜ `UserRepository`:
  - ⬜ `create(user_data) → User`
  - ⬜ `get_by_id(id) → User | None`
  - ⬜ `get_by_email(email) → User | None`
  - ⬜ `update(id, data) → User`
- ⬜ `APIKeyRepository`:
  - ⬜ `create(data) → APIKey`
  - ⬜ `get_by_key_hash(hash) → APIKey | None`
  - ⬜ `list_by_tenant(tenant_id) → list[APIKey]`
  - ⬜ `deactivate(id) → None`

### 2.4 Auth Service — Services

- ⬜ `JWTService`:
  - ⬜ `create_access_token(payload) → str`
  - ⬜ `create_refresh_token(payload) → str`
  - ⬜ `verify_token(token) → TokenPayload`
  - ⬜ `blacklist_token(token) → None` (Redis SET с TTL)
- ⬜ `AuthService`:
  - ⬜ `register(user_data) → User`
  - ⬜ `login(email, password) → TokenPair`
  - ⬜ `refresh(refresh_token) → TokenPair`
  - ⬜ `logout(access_token, refresh_token) → None`
  - ⬜ `get_current_user(token) → User`
- ⬜ `APIKeyService`:
  - ⬜ `generate_key(tenant_id, data) → APIKey`
  - ⬜ `validate_key(key, origin) → bool`
  - ⬜ `revoke_key(id) → None`

### 2.5 Auth Service — Routers (API)

- ⬜ `POST /api/auth/register` — регистрация
- ⬜ `POST /api/auth/login` — вход → TokenPair
- ⬜ `POST /api/auth/refresh` — обновление токена
- ⬜ `POST /api/auth/logout` — выход (blacklist tokens)
- ⬜ `GET  /api/auth/me` — текущий пользователь
- ⬜ `PUT  /api/auth/me` — обновить профиль
- ⬜ `POST /api/auth/api-keys` — создать API Key
- ⬜ `GET  /api/auth/api-keys` — список API Keys
- ⬜ `DELETE /api/auth/api-keys/{id}` — отозвать API Key
- ⬜ `POST /api/auth/validate-key` — валидация API Key (internal)

### 2.6 Auth Service — Middleware

- ⬜ Dependency `get_current_user` (Depends) — извлечение user из JWT
- ⬜ Dependency `get_current_user_optional` — для публичных эндпоинтов

### 2.7 Auth Service — Migrations

- ⬜ `alembic init` + настройка `env.py` (async)
- ⬜ Первая миграция: create auth tables
- ⬜ `alembic upgrade head` — применить

### 2.8 Auth Service — Tests

- ⬜ `test_register` — успех
- ⬜ `test_register` — дубликат email → 409
- ⬜ `test_login` — успех → TokenPair
- ⬜ `test_login` — неверный пароль → 401
- ⬜ `test_login` — несуществующий email → 401
- ⬜ `test_refresh` — успех → новый TokenPair
- ⬜ `test_refresh` — истёкший токен → 401
- ⬜ `test_me` — авторизован → User
- ⬜ `test_me` — не авторизован → 401
- ⬜ `test_api_key_create` — успех
- ⬜ `test_api_key_validate` — валидный ключ + валидный origin → true
- ⬜ `test_api_key_validate` — невалидный origin → false
- ⬜ `test_api_key_revoke` — отозванный ключ не работает

---

## Фаза 2.5: Auth Frontend

### 2.9 Auth Store (Zustand)

- ⬜ State: `user`, `tokens`, `isAuthenticated`
- ⬜ Action: `login(email, password)`
- ⬜ Action: `register(data)`
- ⬜ Action: `logout()`
- ⬜ Action: `refreshToken()`
- ⬜ Persist tokens в `localStorage`

### 2.10 API Client (Axios)

- ⬜ Base instance с `baseURL: "/api"`
- ⬜ Request interceptor: добавлять `Authorization: Bearer {token}`
- ⬜ Response interceptor: при 401 → `refreshToken()` → retry
- ⬜ Response interceptor: при ошибке refresh → `logout()`

### 2.11 Auth Pages

- ⬜ `LoginPage`:
  - ⬜ Форма (email, password) с react-hook-form + zod
  - ⬜ API запрос `POST /api/auth/login`
  - ⬜ Сохранение tokens
  - ⬜ Редирект на `/admin/dashboard`
  - ⬜ Ссылка на регистрацию
- ⬜ `RegisterPage`:
  - ⬜ Форма (email, password, first_name, last_name)
  - ⬜ Валидация (пароль ≥ 8 символов, email формат)
  - ⬜ API запрос `POST /api/auth/register`
  - ⬜ Редирект на `/login`
- ⬜ `ForgotPasswordPage` — заглушка

### 2.12 Protected Routes

- ⬜ `PrivateRoute` компонент — проверка `isAuthenticated`
- ⬜ Redirect на `/login` если не авторизован

### 2.13 Landing Page

- ⬜ `HeroSection` — заголовок, подзаголовок, CTA кнопки ("Создать мероприятие", "Войти")
- ⬜ `FeaturesSection` — 4-6 карточек с описанием возможностей
- ⬜ `PricingSection` — 3 тарифа (Free, Basic, Pro) с ценами и features
- ⬜ `Footer` — контакты, ссылки, copyright

### 2.14 Admin Layout

- ⬜ `Sidebar` — навигация:
  - ⬜ Дашборд
  - ⬜ Мероприятия
  - ⬜ Билеты
  - �� Виджет
  - ⬜ Визитка
  - ⬜ Импорт
  - ⬜ Настройки
- ⬜ `Header` — название организации, аватар, кнопка выхода
- ⬜ `DashboardPage` — заглушка (статистика добавится позже)

---

## Фаза 3: Tenant Service

### 3.1 Tenant Service — Models

- ⬜ Модель `Organization`:
  - ⬜ id (UUID, PK)
  - ⬜ owner_user_id (FK → auth.users)
  - ⬜ name, slug (unique, indexed)
  - ⬜ description, email, phone, website
  - ⬜ logo_url
  - ⬜ plan (enum: free/basic/pro)
  - ⬜ max_events, max_widgets
  - ⬜ is_active
  - ⬜ created_at, updated_at
- ⬜ Модель `Plan`:
  - ⬜ id, name, price
  - ⬜ max_events, max_widgets
  - ⬜ features (ARRAY)
  - ⬜ is_active
- ⬜ Модель `OrganizationMember`:
  - ⬜ id, org_id (FK), user_id
  - ⬜ role (enum: owner/admin/editor)

### 3.2 Tenant Service — API

- ⬜ `POST /api/tenants` — создать организацию
- ⬜ `GET  /api/tenants/my` — моя организация
- ⬜ `PUT  /api/tenants/my` — обновить
- ⬜ `GET  /api/tenants/by-subdomain/{subdomain}` — для визитки (public)
- ⬜ `POST /api/tenants/my/logo` — загрузить логотип → S3
- ⬜ `GET  /api/tenants/my/widget-config` — конфиг виджета
- ⬜ `PUT  /api/tenants/my/widget-config` — обновить конфиг
- ⬜ `PUT  /api/tenants/my/allowed-domains` — домены для виджета
- ⬜ `GET  /api/tenants/plans` — список тарифов (public)

### 3.3 Tenant Service — Business Logic

- ⬜ Проверка уникальности subdomain (slug)
- ⬜ Валидация формата subdomain: `^[a-z0-9][a-z0-9-]*[a-z0-9]$`, длина 3-63
- ⬜ Запрещённые subdomain'ы: `app`, `www`, `api`, `admin`, `widget`, `mail`
- ⬜ Проверка лимитов по тарифу (max_events, max_widgets)
- ⬜ Загрузка логотипа в S3 (aiobotocore):
  - ⬜ Ресайз до 256x256
  - ⬜ Формат: PNG/JPEG
  - ⬜ Max размер: 2 MB
- ⬜ Кэширование конфига в Redis (TTL 5 мин)
- ⬜ Инвалидация кэша при обновлении

### 3.4 Tenant Service — Migrations + Tests

- ⬜ Alembic init + первая миграция
- ⬜ Seed data: 3 тарифных плана (Free, Basic, Pro)
- ⬜ Тест: создание организации
- ⬜ Тест: дубликат subdomain → 409
- ⬜ Тест: невалидный subdomain → 422
- ⬜ Тест: запрещённый subdomain → 422
- ⬜ Тест: получение по subdomain

### 3.5 Tenant Service — Frontend

- ⬜ `SettingsPage` (Admin):
  - ⬜ Форма: название, описание, email, телефон, website
  - ⬜ `SubdomainInput` — проверка доступности в реальном времени (debounce 500ms)
  - ⬜ `LogoUpload` — drag-and-drop, preview
  - ⬜ Кнопка "Сохранить"
- ⬜ `PlanSelector` — выбор тарифа (3 карточки)

---

## Фаза 3.5: Page Service

### 3.6 Page Service — Models

- ⬜ Модель `VisitkaPage`:
  - ⬜ id (UUID, PK)
  - ⬜ tenant_id (FK, unique)
  - ⬜ meta_title (max 60 chars)
  - ⬜ meta_description (max 160 chars)
  - ⬜ theme (enum: default/modern/minimal/dark)
  - ⬜ primary_color (hex: `#3498db`)
  - ⬜ font_family
  - ⬜ is_published
  - ⬜ custom_css (text, optional)
  - ⬜ created_at, updated_at
- ⬜ Модель `Section`:
  - ⬜ id (UUID, PK)
  - ⬜ page_id (FK)
  - ⬜ type (enum: hero/about/events/contacts/gallery)
  - ⬜ order (int)
  - ⬜ enabled (bool)
  - ⬜ data (JSONB):
    - ⬜ hero: `{ title, subtitle, bg_image, cta_text, cta_link }`
    - ⬜ about: `{ title, text, image }`
    - ⬜ events: `{ title, show_map, show_filters, show_list }`
    - ⬜ contacts: `{ email, phone, address, social_links }`
    - ⬜ gallery: `{ title, images[] }`

### 3.7 Page Service — API

- ⬜ `GET    /api/pages/my` — получить страницу текущего tenant'а
- ⬜ `PUT    /api/pages/my` — обновить настройки (theme, colors, SEO)
- ⬜ `GET    /api/pages/by-subdomain/{subdomain}` — для посетителей (public)
- ⬜ `POST   /api/pages/my/sections` — добавить секцию
- ⬜ `PUT    /api/pages/my/sections/{id}` — обновить секцию
- ⬜ `DELETE /api/pages/my/sections/{id}` — удалить секцию
- ⬜ `PUT    /api/pages/my/sections/reorder` — изменить порядок `{ ids: [uuid, uuid, ...] }`
- ⬜ `POST   /api/pages/my/publish` — опубликовать / снять с публикации
- ⬜ `GET    /api/pages/templates` — готовые шаблоны (public)

### 3.8 Page Service — Inter-service

- ⬜ Page → Tenant Service: `GET /api/tenants/by-subdomain/{subdomain}`
- ⬜ Page → Event Service: `GET /api/events?tenant_id={id}`

### 3.9 Page Service — Migrations + Tests

- ⬜ Alembic init + первая миграция
- ⬜ Тест: создание страницы при создании tenant'а
- ⬜ Тест: добавление/удаление/reorder секций
- ⬜ Тест: получение по subdomain
- ⬜ Тест: публикация/снятие с публикации

### 3.10 Page Service — Frontend (Admin)

- ⬜ `VisitkaSettingsPage`:
  - ⬜ `ThemePicker` — 4 темы с preview
  - ⬜ `ColorPicker` — primary color
  - ⬜ `FontPicker` — выбор шрифта
  - ⬜ `SEOSettings` — meta_title, meta_description
- ⬜ `SectionEditor`:
  - ⬜ `SectionList` — drag-and-drop сортировка (react-beautiful-dnd или dnd-kit)
  - ⬜ `AddSectionButton` — выбор типа секции
  - ⬜ `HeroEditor` — title, subtitle, фоновое изображение, CTA
  - ⬜ `AboutEditor` — title, текст, изображение
  - ⬜ `EventsEditor` — toggle: show_map, show_filters, show_list
  - ⬜ `ContactsEditor` — email, phone, address, соцсети
  - ⬜ `GalleryEditor` — загрузка нескольких изображений
- ⬜ `PreviewButton` — открыть preview визитки в новой вкладке
- ⬜ `PublishButton` — опубликовать / снять с публикации

### 3.11 Page Service — Frontend (Visitka)

- ⬜ `VisitkaPage`:
  - ⬜ Определить subdomain из URL
  - ⬜ Загрузить конфиг `GET /api/pages/by-subdomain/{subdomain}`
  - ⬜ Применить тему и стили (CSS variables)
  - ⬜ Рендерить секции в правильном порядке
- ⬜ `VisitkaHero` — hero секция с фоном и CTA
- ⬜ `VisitkaAbout` — блок "О нас"
- ⬜ `VisitkaEvents` — заглушка (карта добавится в Фазе 4)
- ⬜ `VisitkaContacts` — контактная информация

---

## Фаза 4: Event Service

### 4.1 Event Service — Models

- ⬜ Модель `Event`:
  - ⬜ id (UUID, PK)
  - ⬜ tenant_id (FK, indexed)
  - ⬜ title (varchar 200)
  - ⬜ description (text)
  - ⬜ category_id (FK, optional)
  - ⬜ address (varchar 500)
  - ⬜ city (varchar 100, indexed)
  - ⬜ latitude, longitude (double precision)
  - ⬜ location (GEOMETRY(Point, 4326), GIST index)
  - ⬜ start_date (timestamp, indexed)
  - ⬜ end_date (timestamp, optional)
  - ⬜ price_min, price_max (decimal 10,2)
  - ⬜ image_url (text)
  - �� is_published (bool, default false)
  - ⬜ max_tickets (int, optional)
  - ⬜ created_at, updated_at
- ⬜ Модель `Category`:
  - ⬜ id (UUID, PK)
  - ⬜ tenant_id (FK)
  - ⬜ name (varchar 100)
  - ⬜ color (varchar 7, hex)
  - ⬜ icon (varchar 50)

### 4.2 Event Service — PostGIS Queries

- ⬜ Поиск в радиусе:
  ```sql
  ST_DWithin(location, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography, :radius)
  ```
- ⬜ Поиск в bounding box:
  ```sql
  ST_Within(location, ST_MakeEnvelope(:lon1, :lat1, :lon2, :lat2, 4326))
  ```
- ⬜ Кластеризация маркеров:
  ```sql
  ST_ClusterKMeans(location, :num_clusters) OVER()
  ```
- ⬜ Сортировка по расстояни��:
  ```sql
  ST_Distance(location, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography)
  ```

### 4.3 Event Service — API

- ⬜ `POST   /api/events` — создать событие
- ⬜ `GET    /api/events` — список с фильтрами:
  - ⬜ `?category_id=uuid`
  - ⬜ `?city=Москва`
  - ⬜ `?date_from=2026-01-01&date_to=2026-12-31`
  - ⬜ `?lat=55.75&lon=37.62&radius=10000` (метры)
  - ⬜ `?bbox=37.3,55.5,37.9,55.9` (lon1,lat1,lon2,lat2)
  - ⬜ `?search=танцы` (полнотекстовый поиск по title)
  - ⬜ `?sort=date_asc|date_desc|distance|price`
  - ⬜ `?page=1&per_page=20`
  - ⬜ `?tenant_id=uuid` (для виджета/визитки, public)
- ⬜ `GET    /api/events/{id}` — одно событие
- ⬜ `PUT    /api/events/{id}` — обновить
- ⬜ `DELETE /api/events/{id}` — удалить
- ⬜ `POST   /api/events/{id}/image` — загрузить картинку → S3
- ⬜ `GET    /api/events/clusters` — кластеры для карты:
  - ⬜ `?bbox=37.3,55.5,37.9,55.9`
  - ⬜ `?zoom=12`
  - ⬜ `?tenant_id=uuid`
- ⬜ `POST   /api/events/categories` — создать категорию
- ⬜ `GET    /api/events/categories` — список категорий
- ⬜ `PUT    /api/events/categories/{id}` — обновить
- ⬜ `DELETE /api/events/categories/{id}` — удалить

### 4.4 Event Service — Business Logic

- ⬜ Row Level Security — автоматическая фильтрация по tenant_id из JWT
- ⬜ Автоматическое создание `location` из `latitude` + `longitude`
- ⬜ Загрузка изображений в S3 (resize до 1200x800, JPEG/PNG, max 5 MB)
- ⬜ Кэширование Redis:
  - ⬜ Кэш списка событий по ключу `events:{tenant_id}:{filters_hash}` (TTL 1 мин)
  - ⬜ Кэш кластеров `clusters:{tenant_id}:{bbox}:{zoom}` (TTL 5 мин)
  - ⬜ Инвалидация при create/update/delete

### 4.5 Event Service — Migrations + Tests

- ⬜ Alembic init + создание таблиц + GIST индекс
- ⬜ Тест: CRUD событий
- ⬜ Тест: фильтрация по дате, категории, городу
- ⬜ Тест: поиск в радиусе (PostGIS)
- ⬜ Тест: поиск в bounding box
- ⬜ Тест: кластеризация
- ⬜ Тест: пагинация
- ⬜ Тест: tenant isolation (не видны чужие события)

### 4.6 Event Service — Frontend (Admin)

- ⬜ `EventsPage`:
  - ⬜ Таблица событий с пагинацией
  - ⬜ Фильтры: категория, статус (опубликовано/черновик), дата
  - ⬜ Кнопка "Создать событие"
  - ⬜ Действия на каж��ой строке: редактировать, удалить, опубликовать/снять
  - ⬜ Bulk actions: удалить выбранные, опубликовать выбранные
- ⬜ `EventCreatePage`:
  - ⬜ Форма: название, описание (rich text или textarea)
  - ⬜ Выбор категории (dropdown + "Создать новую")
  - ⬜ `DateTimePicker`: дата и время начала + окончания
  - ⬜ `AddressPicker`:
    - ⬜ Input для адреса
    - ⬜ Геокодинг через Yandex Geocoder API → координаты
    - ⬜ Превью маркера на мини-карте в реальном времени
  - ⬜ Загрузка картинки (drag-and-drop, preview)
  - ⬜ Цена: min и max (или "Бесплатно")
  - ⬜ Максимум билетов (optional)
  - ⬜ Кнопки: "Сохранить как черновик", "Опубликовать"
- ⬜ `EventEditPage` — аналогично Create, предзаполненная форма
- ⬜ `CategoryManager` — CRUD категорий (модальное окно)

### 4.7 Event Service — Frontend (Yandex Maps)

- ⬜ Подключить `@yandex/ymaps3`
- ⬜ `YandexMap` компонент:
  - ⬜ Инициализация карты (центр: Москва, зум: 10)
  - ⬜ Кастомные маркеры с иконкой категории и цветом
  - ⬜ Кластеризация маркеров при зуме < 14
  - ⬜ Popup при клике: название, дата, цена, кнопка "Подробнее"
  - ⬜ Обновление маркеров при изменении фильтров (React Query refetch)
  - ⬜ Загрузка событий ��ри перемещении карты (новый bbox → новый запрос)
  - ⬜ Debounce на moveend event (300ms)
- ⬜ `MapFilters` компонент:
  - ⬜ `DateRangePicker` — дата от / дата до
  - ⬜ `CategoryFilter` — мультивыбор (checkbox dropdown)
  - ⬜ `CityFilter` — input с автокомплитом
  - ⬜ `RadiusFilter` — слайдер 1-50 км (появляется при наличии геолокации)
  - ⬜ `PriceRangeFilter` — min/max price slider
  - ⬜ Кнопка "Сбросить фильтры"
- ⬜ `MapMarker` компонент — кастомный HTML-маркер
- ⬜ `MarkerCluster` компонент — кластер с числом

### 4.8 Event Service — Frontend (Visitka)

- ⬜ Обновить `VisitkaEvents` секцию:
  - ⬜ Карта Yandex Maps с маркерами событий tenant'а
  - ⬜ Список событий (карточки) рядом с картой
  - ⬜ Фильтры (если включены в настройках секции)
  - ⬜ Клик на `EventCard` → подсветка маркера на карте
  - ⬜ Клик на маркер → скролл к карточке в списке
- ⬜ `EventCard` — заголовок, дата, место, цена, картинка
- ⬜ `EventDetailPage` — полная страница события (описание, карта, покупка билетов)

---

## Фаза 5: Widget Service

### 5.1 Widget Service — Models

- ⬜ Модель `WidgetConfig`:
  - ⬜ id (UUID, PK)
  - ⬜ tenant_id (FK, unique)
  - ⬜ primary_color (varchar 7)
  - ⬜ marker_icon (varchar 50)
  - ⬜ map_center_lat, map_center_lon
  - ⬜ map_zoom (int, 1-18)
  - ⬜ enabled_filters (ARRAY: date, category, city, price)
  - ⬜ show_list (bool)
  - ⬜ show_search (bool)
  - ⬜ max_events (int)
  - ⬜ custom_css (text, optional)
  - ⬜ created_at, updated_at

### 5.2 Widget Service — API

- ⬜ `GET /api/widget/widget.js?key={api_key}` — генерация персонализированного JS
- ⬜ `GET /api/widget/init` — инициализация (Headers: X-API-Key, Origin)
- ⬜ `GET /api/widget/events` — события tenant'а (Headers: X-API-Key)
- ⬜ `GET /api/widget/config` — конфиг виджета

### 5.3 Widget Service — Security

- ⬜ Валидация API Key: Widget → Auth Service `POST /api/auth/validate-key`
- ⬜ Проверка Origin/Referer: `if origin not in allowed_domains → 403`
- �� Rate Limiting: 100 req/sec per API Key (Redis counter с TTL)
- ⬜ CORS: `Access-Control-Allow-Origin: {matched origin}`

### 5.4 Widget Service — Inter-service

- ⬜ Widget → Auth Service (`POST /api/auth/validate-key`)
- ⬜ Widget → Tenant Service (`GET /api/tenants/by-subdomain/...` или internal)
- ⬜ Widget → Event Service (`GET /api/events?tenant_id=...`)

### 5.5 Widget Service — JS Generator

- ⬜ Шаблон `widget-template.js`:
  - ⬜ IIFE (Immediately Invoked Function Expression)
  - ⬜ Создание Shadow DOM для изоляции стилей
  - ⬜ Подключение Yandex Maps API v3
  - ⬜ Fetch конфига → render карты
  - ⬜ Fetch событий → render маркеров
  - ⬜ Фильтры (если включены)
  - ⬜ Список событий (если включён)
  - ⬜ Responsive design
- ⬜ JS Generator service — инъекция API Key и endpoint URL в шаблон

### 5.6 Widget Service — Migrations + Tests

- ⬜ Alembic init + создание таблиц
- ⬜ Тест: генерация widget.js с валидным API Key
- ⬜ Тест: невалидный API Key → 403
- ⬜ Тест: невалидный Origin → 403
- ⬜ Тест: rate limiting (> 100 req/sec → 429)
- ⬜ Тест: получение событий через widget API

### 5.7 Widget Service — Frontend (Admin)

- ⬜ `WidgetSettingsPage`:
  - ⬜ `ColorPicker` — primary color виджета
  - ⬜ `MapCenterPicker` — клик на Yandex Maps → установить центр
  - ⬜ `ZoomSelector` — slider 1-18
  - ⬜ `FiltersToggle` — checkbox для каждого фильтра (date, category, city, price)
  - ⬜ `ShowListToggle` — показывать список событий под картой
  - ⬜ `ShowSearchToggle` — показывать поиск
  - ⬜ `MaxEventsInput` — максимум событий на карте
- ⬜ `DomainsManager`:
  - ⬜ Список allowed domains
  - ⬜ Добавить домен (input + кнопка)
  - ⬜ Удалить домен
  - ⬜ Валидация формата домена
- ⬜ `APIKeyManager`:
  - ⬜ Список API Keys (name, created_at, status)
  - ⬜ Кнопка "Создать ключ" → модалка с именем
  - ⬜ Показать ключ один раз (copy to clipboard)
  - ⬜ Кнопка "Отозвать" → confirm → deactivate
- ⬜ `EmbedCodeGenerator`:
  - ⬜ Отображение `<script>` кода:
    ```html
    <div id="eventlist-widget"></div>
    <script src="https://widget.eventlist.ru/widget.js?key=YOUR_API_KEY"></script>
    ```
  - ⬜ Кнопка "Копировать код" (copy to clipboard)
- ⬜ `WidgetPreview` — iframe с реальным виджетом

### 5.8 Widget — Integration Test

- ⬜ Создать `test-page.html` (имитация стороннего сайта)
- ⬜ Вставить `<script>` код виджета
- ⬜ Проверить: Shadow DOM изолирует стили
- ⬜ Проверить: события загружаются
- ⬜ Проверить: фильтры работают
- ⬜ Проверить: работает на мобильных (responsive)
- ⬜ Проверить: невалидный Origin → виджет не загружается

---

## Фаза 6: Ticket Service

### 6.1 Ticket Service — Models

- ⬜ Модель `TicketCategory`:
  - ⬜ id (UUID, PK)
  - ⬜ event_id (FK, indexed)
  - ⬜ name (varchar 100)
  - ⬜ price (decimal 10,2)
  - ⬜ max_quantity (int)
  - ⬜ sold_count (int, default 0)
  - ⬜ is_active (bool)
- ⬜ Модель `Order`:
  - ⬜ id (UUID, PK)
  - ⬜ event_id (FK)
  - ⬜ tenant_id (FK)
  - ⬜ customer_email, customer_name, customer_phone
  - ⬜ total_amount (decimal 10,2)
  - ⬜ status (enum: pending/paid/cancelled/refunded)
  - ⬜ payment_id (varchar, YooKassa payment ID)
  - ⬜ created_at, updated_at
- ⬜ Модель `Ticket`:
  - ⬜ id (UUID, PK)
  - ⬜ order_id (FK)
  - ⬜ ticket_category_id (FK)
  - ⬜ qr_code_url (text)
  - ⬜ qr_data (varchar, unique) — данные в QR
  - ⬜ is_used (bool, default false)
  - ⬜ used_at (timestamp, optional)
  - ⬜ created_at

### 6.2 Ticket Service — API

- ⬜ `GET    /api/tickets/categories?event_id=uuid` — категории билетов
- ⬜ `POST   /api/tickets/categories` — создать категорию
- ⬜ `PUT    /api/tickets/categories/{id}` — обновить
- ⬜ `DELETE /api/tickets/categories/{id}` — удалить
- ⬜ `POST   /api/tickets/orders` — создать заказ:
  - ⬜ ��роверить наличие билетов (sold_count < max_quantity)
  - ⬜ Создать Order (status: pending)
  - ⬜ Создать платёж в YooKassa (amount, description, return_url)
  - ⬜ Вернуть `{ order_id, confirmation_url }`
- ⬜ `GET    /api/tickets/orders/{id}` — статус заказа
- ⬜ `POST   /api/tickets/orders/webhook` — callback от YooKassa:
  - ⬜ Проверить подпись webhook'а
  - ⬜ Обновить Order status → `paid`
  - ⬜ Увеличить `sold_count` для каждой категории
  - ⬜ Сгенерировать QR-коды → загрузить в S3
  - ⬜ Создать Ticket записи
  - ⬜ Publish в RabbitMQ: `ticket.purchased`
- ⬜ `GET    /api/tickets/orders/my` — заказы организатора (все заказы его events)
- ⬜ `POST   /api/tickets/verify/{qr_data}` — проверить и использовать билет:
  - ⬜ Найти Ticket по qr_data
  - ⬜ Проверить: is_used == false
  - ⬜ Пометить: is_used = true, used_at = now
  - ⬜ Вернуть: event info, ticket info
- ⬜ `GET    /api/tickets/stats?event_id=uuid` — статистика:
  - ⬜ total_tickets, sold_tickets, total_revenue
  - ⬜ По категориям: name, sold, max, revenue
- ⬜ `POST   /api/tickets/orders/{id}/refund` — возврат средств

### 6.3 Ticket Service — YooKassa Integration

- ⬜ Создание платежа:
  ```python
  Payment.create({
      "amount": {"value": "1500.00", "currency": "RUB"},
      "confirmation": {"type": "redirect", "return_url": "..."},
      "description": "Билет на 'Танцы на крыше'",
      "metadata": {"order_id": "uuid"},
  })
  ```
- ⬜ Обработка webhook (проверка IP YooKassa, signature)
- ⬜ Возврат средств (Refund.create)
- ⬜ Тестовый режим (sandbox) — тестовые карты

### 6.4 Ticket Service — QR Generation

- ⬜ Генерация уникального `qr_data`: `EVL-{order_id[:8]}-{ticket_index}-{random}`
- ⬜ Генерация QR изображения (библиотека `qrcode` + `Pillow`)
- ⬜ Загрузка QR в S3
- ⬜ Верификация: find by qr_data, check is_used

### 6.5 Ticket Service — RabbitMQ

- ⬜ Publish `ticket.purchased`:
  ```json
  {
    "order_id": "uuid",
    "customer_email": "user@example.com",
    "customer_name": "Иван Иванов",
    "event_title": "Танцы на крыше",
    "event_date": "2026-06-01T20:00:00",
    "tickets": [
      {"category": "VIP", "qr_url": "https://s3/.../qr.png"}
    ]
  }
  ```

### 6.6 Ticket Service — Inter-service

- ⬜ Ticket → Event Service: `GET /api/events/{id}` (validate event exists, check is_published)

### 6.7 Ticket Service — Migrations + Tests

- ⬜ Alembic init + создание таблиц
- ⬜ Тест: создание категорий билетов
- ⬜ Тест: создание заказа (успех)
- ⬜ Тест: создание заказа (нет билетов → 409)
- ⬜ Тест: webhook обработка (оплата подтверждена)
- ⬜ Тест: верификация QR (успех)
- ⬜ Тест: верификация QR (уже использован → 409)
- ⬜ Тест: статистика

### 6.8 Ticket Service — Frontend (Visitka)

- ⬜ `TicketSection` (на странице события):
  - ⬜ Список категорий: название, цена, осталось
  - ⬜ Количество билетов (+ / -)
  - ⬜ Итоговая сумма
  - ⬜ Форма покупателя: email, имя, телефон
  - ⬜ Кнопка "Оплатить" → redirect на YooKassa
- ⬜ `OrderStatusPage`:
  - ⬜ Polling статуса заказа (каждые 3 сек)
  - ⬜ Состояния: ожидание → оплачено / ошибка
  - ⬜ При оплате: показать QR-коды билетов
  - ⬜ Кнопка "Скачать билеты" (PDF или изображения)

### 6.9 Ticket Service — Frontend (Admin)

- ⬜ `TicketsPage`:
  - ⬜ Таблица заказов (дата, покупатель, событие, сумма, статус)
  - ⬜ Фильтры: событие, статус, дата
  - ⬜ Сводная статистика: продано билетов, общий доход
  - ⬜ Детали заказа (модалка): список билетов, QR-коды
- ⬜ `TicketCategoryForm`:
  - ⬜ Привязка к событию
  - ⬜ Название, цена, максимальное количество
  - ⬜ Создание / редактирование / удаление
- ⬜ `TicketVerifyPage`:
  - ⬜ Сканер QR (камера) или ввод кода вручную
  - ⬜ Результат: ✅ Валидный / ❌ Уже использован / ❌ Не найден

---

## Фаза 6.5: Import Service

### 6.10 Import Service — Backend

- ⬜ Схемы:
  - ⬜ `ImportRequest` (file: UploadFile)
  - ⬜ `ImportResult` (total, success, errors[], created_event_ids[])
  - ⬜ `ImportError` (row, column, message)
  - ⬜ `ImportHistory` (id, tenant_id, filename, total, success, errors_count, status, created_at)
- ⬜ `CSVParser`:
  - ⬜ Парсинг CSV (csv module или pandas)
  - ⬜ Поддержка кодировок: UTF-8, CP1251 (Windows)
  - ⬜ Маппинг колонок на поля Event
  - ⬜ Обработка пустых строк
- ⬜ `Validator`:
  - ⬜ Обязательные поля: title, address, city, start_date
  - ⬜ Формат координат: lat (-90..90), lon (-180..180)
  - ⬜ Формат дат: ISO 8601 или `DD.MM.YYYY`
  - ⬜ Цена: >= 0
  - ⬜ Лимит: max 1000 строк за раз
  - ⬜ Отчёт об ошибках: `[{ row: 5, column: "latitude", message: "Invalid format" }]`

### 6.11 Import Service — API

- ⬜ `POST /api/import/csv`:
  - ⬜ Принять файл (multipart/form-data)
  - ⬜ Сохранить файл в S3
  - ⬜ Распарсить CSV
  - ⬜ Валидировать каждую строку
  - ⬜ Создать события через Event Service (batch)
  - ⬜ Сохранить результат в ImportHistory
  - ⬜ Publish в RabbitMQ: `csv.imported`
  - ⬜ Вернуть `ImportResult`
- ⬜ `GET  /api/import/template` — скачать шаблон CSV
- ⬜ `GET  /api/import/history` — история импортов
- ⬜ `GET  /api/import/history/{id}` — детали одного импорта (ошибки)

### 6.12 Import Service — CSV Template

```csv
title,description,category,address,city,latitude,longitude,start_date,end_date,price_min,price_max
"Танцы на крыше","Открытый урок","Танцы","ул. Арбат 1","Москва",55.7520,37.5870,2026-06-01T20:00:00,,500,1500
```

### 6.13 Import Service — Inter-service + RabbitMQ

- ⬜ Import → Event Service: `POST /api/events` (для каждого валидного row, или batch endpoint)
- ⬜ Import → RabbitMQ: publish `csv.imported`:
  ```json
  {
    "tenant_id": "uuid",
    "email": "organizer@example.com",
    "filename": "events_june.csv",
    "total": 50,
    "success": 47,
    "errors": 3,
    "error_details": [
      {"row": 12, "message": "Invalid date format"},
      {"row": 25, "message": "Latitude out of range"},
      {"row": 41, "message": "Title is required"}
    ]
  }
  ```

### 6.14 Import Service — Tests

- ⬜ Тест: импорт валидного CSV (все строки → events)
- ⬜ Тест: импорт с ошибками (часть строк невалидна → partial import)
- ⬜ Тест: пустой файл → 422
- ⬜ Тест: неверный формат файла → 422
- ⬜ Тест: превышение ��имита 1000 строк → 422
- ⬜ Тест: скачивание шаблона
- ⬜ Тест: история импортов

### 6.15 Import Service — Frontend (Admin)

- ⬜ `ImportPage`:
  - ⬜ Drag-and-drop зона для CSV файла
  - ⬜ Кнопка "Скачать шаблон"
  - ⬜ После загрузки: превью первых 10 строк (таблица)
  - ⬜ Валидация в реальном времени (ошибки подсвечены красным)
  - ⬜ Кнопка "Импортировать"
  - ⬜ Прогресс-бар (или spinner)
  - ⬜ Результат: "47 из 50 событий создано, 3 ошибки"
  - ⬜ Кнопка "Скачать отчёт об ошибках"
- ⬜ `ImportHistory`:
  - ⬜ Таблица: дата, файл, total, success, errors, статус
  - ⬜ Клик → детали (список ошибок)

---

## Фаза 7: Notification Service + RabbitMQ

### 7.1 RabbitMQ Consumer

- ⬜ Подключение к RabbitMQ (`aio-pika`)
- ⬜ Consumer для очереди `ticket.purchased`:
  - ⬜ Получить payload (order_id, email, event, tickets)
  - ⬜ Отправить email с билетами и QR-кодами
- ⬜ Consumer для очереди `csv.imported`:
  - ⬜ Получить payload (email, filename, total, success, errors)
  - ⬜ Отправить email с результатом импорта
- ⬜ Consumer для очереди `user.registered`:
  - ⬜ Получить payload (email, first_name)
  - ⬜ Отправить welcome email
- ⬜ Обработка ошибок:
  - ⬜ Retry logic (3 попытки с exponential backoff)
  - ⬜ Dead Letter Queue для failed messages
  - ⬜ Логирование ошибок

### 7.2 SMTP Client

- ⬜ Настроить `aiosmtplib` для async отправки
- ⬜ Конфиг: host, port, username, password из env
- ⬜ From: `noreply@eventlist.ru`

### 7.3 Email Templates (Jinja2)

- ⬜ `welcome.html`:
  - ⬜ Приветствие: "Добро пожаловать, {first_name}!"
  - ⬜ Описание возможностей платформы
  - ⬜ Кнопка "Перейти в личный кабинет"
- ⬜ `ticket_purchased.html`:
  - ⬜ "Ваш заказ #{order_id} оплачен!"
  - ⬜ Информация о событии (название, дата, адрес)
  - ⬜ Список билетов с QR-кодами (inline images)
  - ⬜ Инструкция: "Покажите QR-код на входе"
- ⬜ `import_complete.html`:
  - ⬜ "Импорт завершён: {success} из {total}"
  - ⬜ Список ошибок (если есть)
  - ⬜ Кнопка "Открыть мероприятия"
- ⬜ `password_reset.html`:
  - ⬜ "Сброс пароля"
  - ⬜ Ссылка с токеном (TTL 1 час)

### 7.4 Notification Service — Tests

- ⬜ Тест: purchase event → email отправлен (mock SMTP)
- ⬜ Тест: import CSV → email отправлен
- ⬜ Тест: register → welcome email отправлен
- ⬜ Тест: retry при ошибке SMTP
- ⬜ Тест: dead letter queue при 3 failed attempts

---

## Фаза 8: Мониторинг

### 8.1 Prometheus

- ⬜ Написать `prometheus.yml`: