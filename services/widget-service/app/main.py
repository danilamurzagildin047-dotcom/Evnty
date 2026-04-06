from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from prometheus_fastapi_instrumentator import Instrumentator

from app.config import settings
from app.routers.widget_config_router import router as config_router
from app.routers.widget_public_router import router as public_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield


app = FastAPI(
    title="Widget Service",
    description="EventList Widget Service — JS generation, config, events proxy",
    version="0.1.0",
    root_path="/api/widgets",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["X-API-Key", "Content-Type", "Origin", "Referer"],
    expose_headers=["*"],
)

Instrumentator().instrument(app).expose(app, endpoint="/metrics")

app.include_router(config_router)
app.include_router(public_router)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "widget-service"}
