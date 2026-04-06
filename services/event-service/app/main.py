from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from prometheus_fastapi_instrumentator import Instrumentator

from app.config import settings
from app.routers.event_router import router as event_router
from app.routers.category_router import router as category_router
from app.services.storage_service import StorageService


@asynccontextmanager
async def lifespan(app: FastAPI):
    storage = StorageService()
    try:
        await storage.ensure_bucket()
    except Exception:
        pass
    yield


app = FastAPI(
    title="Event Service",
    description="EventList Event Management with PostGIS",
    version="0.1.0",
    root_path="/api/events",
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

app.include_router(event_router)
app.include_router(category_router)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "event-service"}
