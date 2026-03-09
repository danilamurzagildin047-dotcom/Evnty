.PHONY: up down build logs migrate shell ps restart

# Docker Compose dev
COMPOSE_FILE = docker-compose.dev.yml
DC = docker compose -f $(COMPOSE_FILE)

## up — запустить все сервисы
up:
	$(DC) up -d

## down — остановить все сервисы
down:
	$(DC) down

## build — пересобрать все образы
build:
	$(DC) build

## logs — показать логи всех сервисов
logs:
	$(DC) logs -f

## ps — статус контейнеров
ps:
	$(DC) ps

## restart — перезапустить все сервисы
restart:
	$(DC) restart

## shell-db — подключиться к PostgreSQL
shell-db:
	$(DC) exec postgresql psql -U eventlist -d eventlist

## shell-redis — подключиться к Redis
shell-redis:
	$(DC) exec redis redis-cli

## migrate — запустить миграции (указать SERVICE=auth-service и т.д.)
migrate:
	$(DC) exec $(SERVICE) alembic upgrade head

## migrate-create — создать миграцию (указать SERVICE и MSG)
migrate-create:
	$(DC) exec $(SERVICE) alembic revision --autogenerate -m "$(MSG)"
