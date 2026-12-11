import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.endpoints.api import router as api_router
from app.endpoints.v1 import gateway as v1_gateway
from app.endpoints.webhooks import router as webhooks_router
from app.core.config import get_settings
from app.core.crypto import UnreadableSecret
from app.core.database import dispose_engine, engine
from app.providers.openai_compatible import ProviderError
from app.services.errors import AppError
from sqlmodel import SQLModel

import app.core.schema

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("infernet")


async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    logger.info("infernet api starting")
    await _sweep_stale_reservations()
    yield
    await dispose_engine()
    logger.info("infernet api stopped")


async def _sweep_stale_reservations() -> None:
    from app.core.database import AsyncSessionLocal
    from app.services.budget_service import budget_service

    try:
        async with AsyncSessionLocal() as db:
            await budget_service.sweep(db)
            await db.commit()
    except Exception:  # noqa: BLE001, a cold start must not fail on this
        logger.exception("reservation sweep failed on startup")


app = FastAPI(title="infernet", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(status_code=exc.status, content={"detail": exc.message})


@app.exception_handler(ProviderError)
async def provider_error_handler(request: Request, exc: ProviderError) -> JSONResponse:
    return JSONResponse(status_code=502, content={"detail": exc.message})


@app.exception_handler(UnreadableSecret)
async def unreadable_secret_handler(request: Request, exc: UnreadableSecret) -> JSONResponse:
    logger.warning("stored provider key cannot be decrypted, encryption key changed?")
    return JSONResponse(status_code=502, content={"detail": "provider key unreadable"})


app.include_router(api_router.router)
app.include_router(v1_gateway.router)
app.include_router(webhooks_router.router)


@app.get("/ping")
async def ping() -> dict:
    return {"ok": True}
