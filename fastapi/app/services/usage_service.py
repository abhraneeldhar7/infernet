import uuid
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.schema import CostSource, UsageLog, UsageStatus
from utils.helpers import utcnow
from app.repositories.base import usage_log_repository


def _start_of_day(value: date) -> datetime:
    return datetime.combine(value, time.min, tzinfo=timezone.utc)


def _end_of_day(value: date) -> datetime:
    return datetime.combine(value + timedelta(days=1), time.min, tzinfo=timezone.utc) - timedelta(microseconds=1)


def _filters(
    workspace_id: uuid.UUID,
    since: datetime | None,
    until: datetime | None,
    card_id: uuid.UUID | None,
    provider_id: uuid.UUID | None,
    model_id: str | None,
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
    if model_id is not None:
        conditions.append(UsageLog.model_id == model_id)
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

    async def logs(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        from_: date | None = None,
        to: date | None = None,
        card_id: uuid.UUID | None = None,
        provider_id: uuid.UUID | None = None,
        model_id: str | None = None,
    ) -> list[UsageLog]:
        since = _start_of_day(from_) if from_ is not None else None
        until = _end_of_day(to) if to is not None else None
        statement = (
            select(UsageLog)
            .where(*_filters(workspace_id, since, until, card_id, provider_id, model_id))
            .order_by(UsageLog.created_at.desc())
        )
        return list((await db.execute(statement)).scalars().all())


usage_service = UsageService()
