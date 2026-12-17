import uuid
from datetime import datetime, timedelta
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.schema import CostSource, UsageLog, UsageStatus
from utils.helpers import utcnow
from app.repositories.base import usage_log_repository

RANGES: dict[str, timedelta | None] = {
    "1h": timedelta(hours=1),
    "today": None,
    "day": None,
    "month": None,
    "7d": timedelta(days=7),
    "30d": timedelta(days=30),
    "all": None,
}


def start_of_day(now: datetime | None = None) -> datetime:
    now = now or utcnow()
    return now.replace(hour=0, minute=0, second=0, microsecond=0)


def start_of_month(now: datetime | None = None) -> datetime:
    now = now or utcnow()
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def range_start(name: str, now: datetime | None = None) -> datetime | None:
    now = now or utcnow()
    if name == "all":
        return None
    if name == "month":
        return start_of_month(now)
    window = RANGES.get(name)
    if name in ("today", "day") or window is None:
        return start_of_day(now)
    return now - window


def _money(value: Decimal | None) -> str:
    return str(value if value is not None else Decimal("0"))


def _filters(
    workspace_id: uuid.UUID,
    since: datetime | None,
    until: datetime | None,
    card_id: uuid.UUID | None,
    provider_id: uuid.UUID | None,
) -> list:
    """every usage query is scoped to a workspace, the rest narrow it"""
    conditions = [UsageLog.workspace_id == workspace_id]
    if since is not None:
        conditions.append(UsageLog.created_at >= since)
    if until is not None:
        conditions.append(UsageLog.created_at <= until)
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
        workspace_id: uuid.UUID,
        card_id: uuid.UUID,
        provider_id: uuid.UUID,
        model_id: str,
        tokens: dict[str, int],
        cost_usd: Decimal,
        cost_source: CostSource = CostSource.CALCULATED,
        status: UsageStatus = UsageStatus.OK,
        http_status: int | None = None,
        error_code: str | None = None,
        finish_reason: str | None = None,
        streamed: bool = False,
        latency_ms: int | None = None,
        created_at: datetime | None = None,
    ) -> UsageLog:
        return await usage_log_repository.create(
            db,
            UsageLog(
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
                audio_input_tokens=tokens.get("audio_input_tokens", 0),
                audio_output_tokens=tokens.get("audio_output_tokens", 0),
                image_input_tokens=tokens.get("image_input_tokens", 0),
                image_output_tokens=tokens.get("image_output_tokens", 0),
                image_count=tokens.get("image_count", 0),
                audio_seconds=tokens.get("audio_seconds", 0),
                video_seconds=tokens.get("video_seconds", 0),
                request_count=tokens.get("request_count", 0),
                total_tokens=tokens.get("total_tokens", 0),
                cost_usd=float(cost_usd),
                cost_source=cost_source,
                latency_ms=latency_ms,
                created_at=created_at or utcnow(),
            ),
        )

    async def summary(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        range_name: str,
        card_id: uuid.UUID | None = None,
        provider_id: uuid.UUID | None = None,
        start: datetime | None = None,
        end: datetime | None = None,
    ) -> dict:
        since = start if start is not None else range_start(range_name)
        statement = select(
            func.coalesce(func.sum(UsageLog.cost_usd), 0),
            func.coalesce(func.sum(UsageLog.total_tokens), 0),
            func.coalesce(func.sum(UsageLog.input_tokens), 0),
            func.coalesce(func.sum(UsageLog.output_tokens), 0),
            func.coalesce(func.sum(UsageLog.cached_input_tokens), 0),
            func.coalesce(func.sum(UsageLog.reasoning_tokens), 0),
            func.count(UsageLog.usage_id),
        ).where(*_filters(workspace_id, since, end, card_id, provider_id))
        cost, total, input_tokens, output_tokens, cached_input, reasoning, requests = (
            await db.execute(statement)
        ).one()
        return {
            "since": since,
            "cost_usd": cost,
            "total_tokens": total,
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
            "cached_input_tokens": cached_input,
            "reasoning_tokens": reasoning,
            "requests": requests,
        }

    async def series(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        range_name: str,
        card_id: uuid.UUID | None = None,
        provider_id: uuid.UUID | None = None,
        start: datetime | None = None,
        end: datetime | None = None,
    ) -> list[dict]:
        since = start if start is not None else range_start(range_name)
        filters = _filters(workspace_id, since, end, card_id, provider_id)
        if since is None:
            since = (
                await db.execute(select(func.min(UsageLog.created_at)).where(*filters))
            ).scalar_one_or_none()
            if since is None:
                return []
        window_end = end or utcnow()
        duration = window_end - since
        if duration <= timedelta(hours=2):
            unit = "minute"
        elif duration <= timedelta(days=2):
            unit = "hour"
        else:
            unit = "day"
        bucket = func.date_trunc(unit, UsageLog.created_at).label("bucket")
        statement = (
            select(
                bucket,
                func.coalesce(func.sum(UsageLog.total_tokens), 0),
                func.coalesce(func.sum(UsageLog.cost_usd), 0),
                func.count(UsageLog.usage_id),
            )
            .where(*filters)
            .group_by(bucket)
            .order_by(bucket)
        )
        rows = (await db.execute(statement)).all()
        return [
            {
                "bucket": row[0],
                "total_tokens": row[1],
                "cost_usd": row[2],
                "requests": row[3],
            }
            for row in rows
        ]

    async def logs(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        range_name: str,
        card_id: uuid.UUID | None = None,
        provider_id: uuid.UUID | None = None,
        limit: int = 50,
        start: datetime | None = None,
        end: datetime | None = None,
    ) -> list[UsageLog]:
        since = start if start is not None else range_start(range_name)
        statement = (
            select(UsageLog)
            .where(*_filters(workspace_id, since, end, card_id, provider_id))
            .order_by(UsageLog.created_at.desc())
            .limit(max(1, min(limit, 200)))
        )
        return list((await db.execute(statement)).scalars().all())


usage_service = UsageService()
