import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from prometheus_fastapi_instrumentator import Instrumentator

from app.config import settings
from app.dependencies import async_session_factory
from app.routers.category_router import router as category_router
from app.routers.order_router import router as order_router
from app.routers.ticket_router import router as ticket_router
from app.services.storage_service import StorageService


async def _cancel_expired_orders() -> None:
    """Background task: cancel pending orders older than 10 minutes."""
    from app.models.order import OrderStatus
    from app.repositories.order_repository import OrderRepository

    while True:
        await asyncio.sleep(60)
        try:
            async with async_session_factory() as db:
                repo = OrderRepository(db)
                expired = await repo.find_expired_pending(timeout_minutes=10)
                for order in expired:
                    await repo.update_status(order, OrderStatus.CANCELLED)
        except Exception:
            pass


@asynccontextmanager
async def lifespan(app: FastAPI):
    storage = StorageService()
    try:
        await storage.ensure_bucket()
    except Exception:
        pass
    task = asyncio.create_task(_cancel_expired_orders())
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


app = FastAPI(
    title="Ticket Service",
    description="EventList Ticket & Order Management",
    version="0.1.0",
    root_path="/api/tickets",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Instrumentator().instrument(app).expose(app, endpoint="/metrics")

app.include_router(category_router)
app.include_router(order_router)
app.include_router(ticket_router)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "ticket-service"}
