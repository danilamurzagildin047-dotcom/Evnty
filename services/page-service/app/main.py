from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from prometheus_fastapi_instrumentator import Instrumentator

from app.config import settings
from app.routers.page_router import router as page_router

app = FastAPI(
    title="Page Service",
    description="EventList Visitka Page Builder",
    version="0.1.0",
    root_path="/api/pages",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Instrumentator().instrument(app).expose(app, endpoint="/metrics")

app.include_router(page_router)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "page-service"}
