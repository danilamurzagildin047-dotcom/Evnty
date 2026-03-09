# EventList Platform

> SaaS-платформа для организаторов мероприятий на микросервисной архитектуре.

EventList позволяет создавать мероприятия, размещать их на интерактивной карте Yandex Maps,
встраивать виджет с картой на сторонние сайты, создавать сайты-визитки с собственным
поддоменом (`*.eventlist.ru`), продавать билеты через ЮKassa и импортировать мероприятия из CSV.

---

## Архитектура

### Микросервисы (Python FastAPI)

| Сервис               | Порт  | Ответственность                                                       |
| -------------------- | ----- | --------------------------------------------------------------------- |
| auth-service         | :8001 | JWT access/refresh, OAuth2, регистрация/вход, API Key генерация       |
| tenant-service       | :8002 | CRUD организаций, поддомены, тарифы, allowed domains                  |
| event-service        | :8003 | CRUD мероприятий, PostGIS геозапросы, кластеризация, фильтрация       |
| page-service         | :8004 | Конфиг визитки, секции (hero/about/events/contacts), SEO, темы        |
| widget-service       | :8005 | Генерация widget.js, API Key валидация, Origin проверка, Shadow DOM   |
| ticket-service       | :8006 | Билеты, заказы, ЮKassa интеграция, QR-коды                           |
| import-service       | :8007 | CSV парсинг, валидация, batch-создание событий                        |
| notification-service | :8008 | RabbitMQ consumer, email отправка по HTML-шаблонам                    |

### Инфраструктура

| Компонент        | Порт        | Назначение                                        |
| ---------------- | ----------- | ------------------------------------------------- |
| Traefik          | 80,443,8080 | Reverse proxy, wildcard routing, rate limit, CORS  |
| PostgreSQL       | 5432        | PostGIS, multi-tenant schema                       |
| Redis            | 6379        | API cache, rate limits, JWT blacklist, sessions     |
| RabbitMQ         | 5672,15672  | Async messaging                                    |
| Frontend (nginx) | 3000        | React SPA static server                            |

### Frontend — React SPA

| Приложение     | URL                | Описание                                       |
| -------------- | ------------------ | ---------------------------------------------- |
| Landing Page   | eventlist.ru       | О сервисе, тарифы, регистрация                 |
| Admin Panel    | app.eventlist.ru   | Управление организацией, событиями, виджетом   |
| Visitka        | *.eventlist.ru     | Публичный сайт организатора с картой           |

---

## Технологии

**Backend:** Python 3.12, FastAPI, SQLAlchemy 2.0 (async), Alembic, Pydantic v2, python-jose, httpx, aio-pika

**Frontend:** TypeScript, React 18, Vite, Tailwind CSS, Zustand, @tanstack/react-query, react-hook-form + zod, Yandex Maps API v3

---

## Быстрый старт

```bash
# Клонировать репозиторий
git clone <repo-url>
cd eventlist

# Скопировать переменные окружения
cp .env.example .env

# Запустить все сервисы
make up

# Остановить
make down

# Логи
make logs
```

## Полезные ссылки (dev)

- **Frontend:** http://localhost:3000
- **Traefik Dashboard:** http://localhost:8080
- **RabbitMQ Management:** http://localhost:15672 (guest/guest)
- **Auth Service Docs:** http://localhost:8001/docs
- **Tenant Service Docs:** http://localhost:8002/docs
- **Event Service Docs:** http://localhost:8003/docs

---

## Лицензия

Private