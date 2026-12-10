"""usage and audit read endpoints

range is a small enum, not a query language. today, 1h, 7d and 30d cover every
screen the product needs.
"""
import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_workspace
from app.core.database import get_db
from app.schemas.entities import UsageSummaryOut
from app.services import card_service
from app.services.audit_service import audit_service
from app.services.budget_service import budget_service
from app.services.usage_service import usage_service

router = APIRouter(prefix="/workspaces/{workspace_id}", tags=["usage"])


@router.get("/cards/{card_id}/usage", response_model=UsageSummaryOut)
async def card_usage(
    card_id: uuid.UUID,
    workspace_id: uuid.UUID = Depends(require_workspace),
    range: str = Query(default="today", pattern="^(1h|today|7d|30d)$"),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """totals for one card over one range, plus what is left on its quota"""
    card = await card_service.get_owned(db, workspace_id, card_id)
    summary = await usage_service.summary(db, card_id, range)
    limits = await budget_service.limits(db, card)
    return {
        "card_id": card_id,
        **summary,
        "remaining_tokens": limits["remaining_tokens"],
        "token_quota_daily": limits["daily_quota"],
        "token_quota_monthly": limits["monthly_quota"],
        "soft_threshold_pct": limits["soft_threshold_pct"],
    }


@router.get("/cards/{card_id}/usage/logs")
async def card_usage_logs(
    card_id: uuid.UUID,
    workspace_id: uuid.UUID = Depends(require_workspace),
    range: str = Query(default="today", pattern="^(1h|today|7d|30d)$"),
    limit: int = Query(default=50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    """the recent request log. never contains prompt or response text."""
    await card_service.get_owned(db, workspace_id, card_id)
    return await usage_service.logs(db, card_id, range, limit)


@router.get("/cards/{card_id}/history")
async def card_history(
    card_id: uuid.UUID,
    workspace_id: uuid.UUID = Depends(require_workspace),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    """who changed this card and when, from system_logs"""
    card = await card_service.get_owned(db, workspace_id, card_id)
    return await audit_service.list_for_entity(db, "card", card["card_id"])
