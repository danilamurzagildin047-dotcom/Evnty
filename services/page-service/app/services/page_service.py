import uuid

from fastapi import HTTPException
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.visitka_page import SitePage
from app.repositories.page_repository import PageRepository
from app.repositories.section_repository import SectionRepository
from app.schemas.page import (
    PageUpdate,
    SiteCreate,
    SectionCreate,
    SectionUpdate,
    TemplateResponse,
)

CACHE_PREFIX = "page:"
CACHE_TTL = 300  # 5 минут

TEMPLATES: list[TemplateResponse] = [
    TemplateResponse(
        name="Базовый",
        description="Простой сайт с hero-секцией и контактами",
        theme="default",
        primary_color="#3498db",
        sections=[
            SectionCreate(
                type="hero",
                order=0,
                data={"title": "Добро пожаловать", "subtitle": "Мы рады вас видеть", "cta_text": "Подробнее", "cta_link": "#about"},
            ),
            SectionCreate(type="about", order=1, data={"title": "О нас", "text": "Расскажите о себе"}),
            SectionCreate(type="events", order=2, data={"title": "Мероприятия", "show_map": True, "show_filters": False, "show_list": True}),
            SectionCreate(type="contacts", order=3, data={"email": "", "phone": "", "address": ""}),
        ],
    ),
    TemplateResponse(
        name="Современный",
        description="Тёмная тема с галереей и социальными ссылками",
        theme="modern",
        primary_color="#6366f1",
        sections=[
            SectionCreate(
                type="hero",
                order=0,
                data={"title": "Мы создаём события", "subtitle": "Присоединяйтесь", "cta_text": "Смотреть события", "cta_link": "#events"},
            ),
            SectionCreate(type="about", order=1, data={"title": "О нас", "text": ""}),
            SectionCreate(type="gallery", order=2, data={"title": "Галерея", "images": []}),
            SectionCreate(type="events", order=3, data={"title": "Мероприятия", "show_map": True, "show_filters": True, "show_list": True}),
            SectionCreate(type="contacts", order=4, data={"email": "", "phone": "", "address": "", "social_links": {}}),
        ],
    ),
    TemplateResponse(
        name="Минимал",
        description="Минималистичный дизайн — только события и контакты",
        theme="minimal",
        primary_color="#10b981",
        sections=[
            SectionCreate(type="events", order=0, data={"title": "Мероприятия", "show_map": False, "show_filters": False, "show_list": True}),
            SectionCreate(type="contacts", order=1, data={"email": "", "phone": ""}),
        ],
    ),
]


class PageService:
    def __init__(self, db: AsyncSession, redis: Redis):
        self.page_repo = PageRepository(db)
        self.section_repo = SectionRepository(db)
        self.redis = redis

    # ─── Мульти-сайт CRUD ─────────────────────────────────────

    async def list_sites(self, tenant_id: uuid.UUID) -> list[SitePage]:
        return await self.page_repo.list_by_tenant(tenant_id)

    async def create_site(self, tenant_id: uuid.UUID, data: SiteCreate) -> SitePage:
        page = await self.page_repo.create(tenant_id, data)
        # Создаём базовые секции для нового сайта
        default_sections = [
            SectionCreate(
                type="hero", order=0,
                data={"title": data.name, "subtitle": "", "bg_image": "", "cta_text": "Подробнее", "cta_link": "#events"},
            ),
            SectionCreate(
                type="events", order=1,
                data={"title": "Мероприятия", "show_map": True, "show_filters": False, "show_list": True},
            ),
            SectionCreate(
                type="contacts", order=2,
                data={"email": "", "phone": "", "address": ""},
            ),
        ]
        for section_data in default_sections:
            await self.section_repo.create(page.id, section_data)
        # Перезагружаем страницу с секциями
        page = await self.page_repo.get_by_id(page.id)
        return page

    async def get_site(self, tenant_id: uuid.UUID, page_id: uuid.UUID) -> SitePage:
        page = await self.page_repo.get_by_id(page_id)
        if not page or page.tenant_id != tenant_id:
            raise HTTPException(404, "Сайт не найден")
        return page

    async def update_site(self, tenant_id: uuid.UUID, page_id: uuid.UUID, data: PageUpdate) -> SitePage:
        page = await self.get_site(tenant_id, page_id)
        page = await self.page_repo.update(page, data)
        await self._invalidate_cache(tenant_id)
        return page

    async def delete_site(self, tenant_id: uuid.UUID, page_id: uuid.UUID) -> None:
        page = await self.get_site(tenant_id, page_id)
        await self.page_repo.delete(page)
        await self._invalidate_cache(tenant_id)

    # ─── Обратная совместимость (один сайт /my) ───────────────

    async def get_or_create_page(self, tenant_id: uuid.UUID) -> SitePage:
        page = await self.page_repo.get_by_tenant(tenant_id)
        if not page:
            page = await self.page_repo.create(tenant_id)
        return page

    async def update_page(self, tenant_id: uuid.UUID, data: PageUpdate) -> SitePage:
        page = await self.get_or_create_page(tenant_id)
        page = await self.page_repo.update(page, data)
        await self._invalidate_cache(tenant_id)
        return page

    # ─── Публичные ─────────────────────────────────────────────

    async def get_by_subdomain(self, subdomain: str) -> SitePage:
        cached = await self.redis.get(f"{CACHE_PREFIX}{subdomain}")
        if cached:
            import json
            json.loads(cached)

        page = await self.page_repo.get_by_slug(subdomain)
        if not page or not page.is_published:
            raise HTTPException(404, "Страница не найдена или не опубликована")

        await self._cache_page(subdomain, page)

        # Счётчик просмотров
        from datetime import date
        today = date.today().isoformat()
        await self.redis.incr(f"page:views:{page.id}")
        daily_key = f"page:views:{page.id}:{today}"
        await self.redis.incr(daily_key)
        await self.redis.expire(daily_key, 30 * 24 * 3600)  # 30 дней

        return page

    async def get_stats(self, tenant_id: uuid.UUID, page_id: uuid.UUID) -> dict:
        from datetime import date, timedelta
        page = await self.get_site(tenant_id, page_id)

        total_raw = await self.redis.get(f"page:views:{page.id}")
        total_views = int(total_raw) if total_raw else 0

        views_by_day = []
        views_7d = 0
        for i in range(6, -1, -1):
            day = (date.today() - timedelta(days=i)).isoformat()
            raw = await self.redis.get(f"page:views:{page.id}:{day}")
            count = int(raw) if raw else 0
            views_by_day.append({"date": day, "views": count})
            views_7d += count

        return {
            "total_views": total_views,
            "views_7d": views_7d,
            "views_by_day": views_by_day,
        }

    async def get_summary_stats(self, tenant_id: uuid.UUID) -> dict:
        sites = await self.page_repo.list_by_tenant(tenant_id)
        total_sites = len(sites)
        published_sites = sum(1 for s in sites if s.is_published)

        total_views = 0
        for site in sites:
            raw = await self.redis.get(f"page:views:{site.id}")
            total_views += int(raw) if raw else 0

        return {
            "total_sites": total_sites,
            "published_sites": published_sites,
            "total_views": total_views,
        }

    # ─── Секции ────────────────────────────────────────────────

    async def add_section(self, tenant_id: uuid.UUID, page_id: uuid.UUID, data: SectionCreate) -> "Section":  # type: ignore[name-defined]
        page = await self.get_site(tenant_id, page_id)
        section = await self.section_repo.create(page.id, data)
        await self._invalidate_cache(tenant_id)
        return section

    async def update_section(
        self, tenant_id: uuid.UUID, page_id: uuid.UUID, section_id: uuid.UUID, data: SectionUpdate
    ) -> "Section":  # type: ignore[name-defined]
        page = await self.get_site(tenant_id, page_id)
        section = await self.section_repo.get_by_id(section_id)
        if not section or section.page_id != page.id:
            raise HTTPException(404, "Секция не найдена")
        section = await self.section_repo.update(section, data)
        await self._invalidate_cache(tenant_id)
        return section

    async def delete_section(self, tenant_id: uuid.UUID, page_id: uuid.UUID, section_id: uuid.UUID) -> None:
        page = await self.get_site(tenant_id, page_id)
        section = await self.section_repo.get_by_id(section_id)
        if not section or section.page_id != page.id:
            raise HTTPException(404, "Секция не найдена")
        await self.section_repo.delete(section)
        await self._invalidate_cache(tenant_id)

    async def reorder_sections(self, tenant_id: uuid.UUID, page_id: uuid.UUID, ids: list[uuid.UUID]) -> list:
        page = await self.get_site(tenant_id, page_id)
        await self.section_repo.reorder(page.id, ids)
        sections = await self.section_repo.get_by_page(page.id)
        await self._invalidate_cache(tenant_id)
        return sections

    async def toggle_publish(self, tenant_id: uuid.UUID, page_id: uuid.UUID, is_published: bool) -> SitePage:
        page = await self.get_site(tenant_id, page_id)
        page = await self.page_repo.set_published(page, is_published)
        await self._invalidate_cache(tenant_id)
        return page

    @staticmethod
    def get_templates() -> list[TemplateResponse]:
        return TEMPLATES

    async def _cache_page(self, subdomain: str, page: SitePage) -> None:
        import json
        from app.schemas.page import PagePublicResponse

        data = PagePublicResponse.model_validate(page).model_dump_json()
        await self.redis.set(f"{CACHE_PREFIX}{subdomain}", data, ex=CACHE_TTL)

    async def _invalidate_cache(self, tenant_id: uuid.UUID) -> None:
        cursor = 0
        while True:
            cursor, keys = await self.redis.scan(cursor, match=f"{CACHE_PREFIX}*", count=100)
            if keys:
                await self.redis.delete(*keys)
            if cursor == 0:
                break
