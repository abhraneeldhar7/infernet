"""health and environment self check"""
from fastapi import APIRouter
from sqlalchemy import text

from app.core.config import get_settings
from app.core.database import engine
from app.schemas.entities import Reply

router = APIRouter(tags=["health"])


@router.get("/healthz")
async def healthz() -> dict:
    database = "down"
    try:
        async with engine.connect() as connection:
            await connection.execute(text("select 1"))
        database = "up"
    except Exception:  # noqa: BLE001, health must answer even when the db is gone
        database = "down"

    settings = get_settings()
    return {
        "status": "ok" if database == "up" else "degraded",
        "database": database,
        "clerk_configured": bool(settings.CLERK_SECRET_KEY and settings.CLERK_JWT_KEY),
        "webhook_configured": bool(settings.CLERK_WEBHOOK_SECRET),
    }


@router.get("/ping", response_model=Reply)
async def ping() -> Reply:
    return Reply(detail="pong")
