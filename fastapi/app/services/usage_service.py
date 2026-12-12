import json
import uuid
from datetime import datetime, timedelta
from decimal import Decimal
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.schema import CostSource, UsageLog, UsageStatus
from utils.helpers import utcnow
from app.repositories.base import usage_log_repository

RANGES: dict[str, timedelta | None] = {
    "1h": timedelta(hours=1),
    "today": None,
    "7d": timedelta(days=7),
    "30d": timedelta(days=30),
}


def start_of_day(now: datetime | None = None) -> datetime:
    now = now or utcnow()
    return now.replace(hour=0, minute=0, second=0, microsecond=0)


def start_of_month(now: datetime | None = None) -> datetime:
    now = now or utcnow()
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def range_start(name: str, now: datetime | None = None) -> datetime:
    now = now or utcnow()
    window = RANGES.get(name)
    if name == "today" or window is None:
        return start_of_day(now)
    return now - window


def _json(value: Any) -> str | None:
    if value is None:
        return None
    return value if isinstance(value, str) else json.dumps(value, default=str)


def _money(value: Decimal | None) -> str:
    return str(value if value is not None else Decimal("0"))


def _filters(
    workspace_id: uuid.UUID,
    since: datetime,
    card_id: uuid.UUID | None,
    provider_id: uuid.UUID | None,
) -> list:
    """every usage query is scoped to a workspace, the rest narrow it"""
    conditions = [UsageLog.workspace_id == workspace_id, UsageLog.created_at >= since]
    if card_id is not None:
        conditions.append(UsageLog.card_id == card_id)
    if provider_id is not None:
        conditions.append(UsageLog.provider_id == provider_id)
    return conditions


class UsageService:
    async def record(
        self,
        db: AsyncSession,
        *,
        request_id: str,
        workspace_id: uuid.UUID,
        card_id: uuid.UUID,
        provider_id: uuid.UUID,
        model_id: str,
        tokens: dict[str, int],
        cost_usd: Decimal,
        price_snapshot: dict | None = None,
        cost_source: CostSource = CostSource.CALCULATED,
        status: UsageStatus = UsageStatus.OK,
        http_status: int | None = None,
        error_code: str | None = None,
        finish_reason: str | None = None,
        streamed: bool = False,
        latency_ms: int | None = None,
        ttft_ms: int | None = None,
        created_at: datetime | None = None,
    ) -> UsageLog:
        return await usage_log_repository.create(
            db,
            UsageLog(
                request_id=request_id,
                workspace_id=workspace_id,
                card_id=card_id,
                provider_id=provider_id,
                model_id=model_id,
                status=status,
                http_status=http_status,
                error_code=error_code,
                finish_reason=finish_reason,
                streamed=streamed,
                input_tokens=tokens.get("input_tokens", 0),
                output_tokens=tokens.get("output_tokens", 0),
                cached_input_tokens=tokens.get("cached_input_tokens", 0),
                reasoning_tokens=tokens.get("reasoning_tokens", 0),
                cache_write_tokens=tokens.get("cache_write_tokens", 0),
                total_tokens=tokens.get("total_tokens", 0),
                price_snapshot=_json(price_snapshot),
                cost_usd=float(cost_usd),
                cost_source=cost_source,
                latency_ms=latency_ms,
                ttft_ms=ttft_ms,
                created_at=created_at or utcnow(),
            ),
        )

    async def spent(
        self,
        db: AsyncSession,
        card_id: uuid.UUID,
        since: datetime | None = None,
    ) -> dict[str, Decimal | int]:
        conditions = [UsageLog.card_id == card_id]
        if since is not None:
            conditions.append(UsageLog.created_at >= since)
        statement = select(
            func.coalesce(func.sum(UsageLog.cost_usd), 0),
            func.coalesce(func.sum(UsageLog.total_tokens), 0),
            func.count(),
        ).where(*conditions)
        row = (await db.execute(statement)).one()
        return {
            "cost_usd": Decimal(str(row[0] or 0)),
            "tokens": int(row[1] or 0),
            "requests": int(row[2] or 0),
        }

    async def summary(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        range_name: str,
        card_id: uuid.UUID | None = None,
        provider_id: uuid.UUID | None = None,
    ) -> dict:
        since = range_start(range_name)
        statement = (
            select(
                func.coalesce(func.sum(UsageLog.cost_usd), 0),
                func.coalesce(func.sum(UsageLog.total_tokens), 0),
                func.coalesce(func.sum(UsageLog.input_tokens), 0),
                func.coalesce(func.sum(UsageLog.output_tokens), 0),
                func.coalesce(func.sum(UsageLog.cached_input_tokens), 0),
                func.coalesce(func.sum(UsageLog.reasoning_tokens), 0),
                func.count(),
            )
            .where(*_filters(workspace_id, since, card_id, provider_id))
        )
        row = (await db.execute(statement)).one()
        return {
            "range": range_name,
            "since": since,
            "cost_usd": _money(row[0]),
            "total_tokens": int(row[1] or 0),
            "input_tokens": int(row[2] or 0),
            "output_tokens": int(row[3] or 0),
            "cached_input_tokens": int(row[4] or 0),
            "reasoning_tokens": int(row[5] or 0),
            "requests": int(row[6] or 0),
        }

    async def logs(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        range_name: str,
        card_id: uuid.UUID | None = None,
        provider_id: uuid.UUID | None = None,
        limit: int = 50,
    ) -> list[UsageLog]:
        since = range_start(range_name)
        statement = (
            select(UsageLog)
            .where(*_filters(workspace_id, since, card_id, provider_id))
            .order_by(UsageLog.created_at.desc())
            .limit(max(1, min(limit, 200)))
        )
        return list((await db.execute(statement)).scalars().all())

    async def last_input_tokens(self, db: AsyncSession, card_id: uuid.UUID) -> int | None:
        statement = (
            select(UsageLog.input_tokens)
            .where(UsageLog.card_id == card_id, UsageLog.input_tokens > 0)
            .order_by(UsageLog.created_at.desc())
            .limit(1)
        )
        value = (await db.execute(statement)).scalar()
        return int(value) if value else None


usage_service = UsageService()
