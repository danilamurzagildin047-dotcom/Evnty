# Copilot Instructions — EventList Platform

## Общие правила

- Всегда используй async/await для Python кода
- Используй SQLAlchemy 2.0 Mapped style для моделей
- Используй Pydantic v2 с `model_config = ConfigDict(from_attributes=True)`
- Для TypeScript используй строгую типизацию, не используй `any`
- Для стилей используй только Tailwind CSS классы
- Следуй Repository → Service → Router паттерну на бэкенде
- Все API ответы оборачивай в Pydantic схемы

## Структура микросервиса

Каждый микросервис следует структуре:
```
services/<name>/app/
├── main.py          # FastAPI app
├── config.py        # pydantic BaseSettings
├── dependencies.py  # get_db, get_redis, get_current_user
├── models/          # SQLAlchemy models
├── schemas/         # Pydantic schemas
├── routers/         # API endpoints
├── services/        # Business logic
├── repositories/    # Database queries
├── middleware/       # Custom middleware
└── utils/           # Helpers
```

## Конвенции именования

- Python файлы: `snake_case`
- Python классы: `PascalCase`
- API endpoints: `kebab-case` в URL, `snake_case` в теле
- TypeScript компоненты: `PascalCase`
- TypeScript файлы: `PascalCase.tsx` для компонентов, `camelCase.ts` для утилит
- CSS классы: Tailwind utility classes

## Переменные окружения

Все конфигурации через `.env` файл и pydantic `BaseSettings`. Никогда не хардкодь секреты.
