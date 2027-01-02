import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from sqlalchemy import text
from sqlmodel import SQLModel

from app.core.config import get_settings
from app.core.database import AsyncSessionLocal, dispose_engine, engine
from app.core.errors import AppError
from app.core.logging import configure_logging
from app.core.middleware import BodySizeLimitMiddleware
from app.core.redis import close_redis, get_redis_client
from app.endpoints.api import router as api_router
from app.endpoints.v1 import gateway as v1_gateway
from app.endpoints.webhooks import router as webhooks_router
from app.providers.openai_compatible import close_http
from app.services.system_log_service import drain_system_logs
from app.services.usage_engine import usage_engine
from utils.helpers import limiter, rate_limit_exceeded_handler

configure_logging()
logger = logging.getLogger("infernet")


async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    flush_worker = asyncio.create_task(usage_engine.flush_loop())
    logger.info("infernet api starting")
    try:
        yield
    finally:
        flush_worker.cancel()
        try:
            await flush_worker
        except asyncio.CancelledError:
            pass
        await usage_engine.flush_all()
        await drain_system_logs()
        await close_redis()
        await close_http()
        await dispose_engine()
        logger.info("infernet api stopped")


app = FastAPI(title="infernet", version="0.1.0", lifespan=lifespan)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, rate_limit_exceeded_handler)

app.add_middleware(BodySizeLimitMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def exception_handler(request: Request, exc: Exception) -> JSONResponse:
    if isinstance(exc, AppError):
        logger.error(
            "AppError",
            extra={
                "method": request.method,
                "path": request.url.path,
                "status": exc.status,
                "error": exc.message,
            },
        )
        return JSONResponse(status_code=exc.status, content={"detail": exc.message})
    logger.exception(
        "unhandled error",
        extra={"method": request.method, "path": request.url.path},
    )
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


app.include_router(api_router.router)
app.include_router(v1_gateway.router)
app.include_router(webhooks_router.router)


@app.get("/")
def hello():
    return {"paul": "atreides"}


async def _check_database() -> bool:
    async def query() -> None:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))

    try:
        await asyncio.wait_for(query(), timeout=2.0)
        return True
    except Exception:
        logger.exception("health database check failed")
        return False


async def _check_redis() -> bool:
    try:
        await asyncio.wait_for(get_redis_client().ping(), timeout=2.0)
        return True
    except Exception:
        logger.exception("health redis check failed")
        return False


@app.get("/health")
async def health() -> JSONResponse:
    database_ok, redis_ok = await asyncio.gather(_check_database(), _check_redis())
    healthy = database_ok and redis_ok
    return JSONResponse(
        status_code=200 if healthy else 503,
        content={
            "status": "ok" if healthy else "unavailable",
            "checks": {
                "database": "ok" if database_ok else "error",
                "redis": "ok" if redis_ok else "error",
            },
        },
    )
