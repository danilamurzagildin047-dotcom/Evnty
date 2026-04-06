from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from prometheus_fastapi_instrumentator import Instrumentator

from app.config import settings
from app.routers.auth_router import router as auth_router
from app.routers.api_key_router import router as api_key_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    yield
    # Shutdown


app = FastAPI(
    title="Auth Service",
    description="EventList Authentication & Authorization",
    version="0.1.0",
    root_path="/api/auth",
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

app.include_router(auth_router)
app.include_router(api_key_router)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "auth-service"}
