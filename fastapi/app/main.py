"""app wiring

/api is the user api, verified with clerk session tokens.
/v1 is the openai compatible gateway, verified with api-key.
/webhooks/clerk is public but svix signed.
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import gateway, health, router as api_router, webhooks
from app.api.middleware import install as install_guard
from app.core.config import get_settings
from app.core.crypto import UnreadableSecret
from app.core.database import dispose_engine
from app.providers.base import ProviderError
from app.services.errors import AppError

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("infernet")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("infernet api starting")
    await _sweep_stale_reservations()
    yield
    await dispose_engine()
    logger.info("infernet api stopped")


async def _sweep_stale_reservations() -> None:
    """release reservations a dead process left on a card's token quota"""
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
install_guard(app)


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


app.include_router(health.router)
app.include_router(api_router.api_router)
app.include_router(gateway.router)
app.include_router(webhooks.router)


@app.get("/")
async def root() -> dict:
    return {"name": "infernet", "docs": "/docs", "gateway": "/v1"}
