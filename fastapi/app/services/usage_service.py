import logging
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import SQLModel
from utils.helpers import utcnow

from app.core import entity
from app.core.cache import get_cache
from app.services.usage_engine import usage_engine

logger = logging.getLogger(__name__)


class UsageLogPageResponse(SQLModel):
    items: list[entity.UsageLog]
    total: int
    limit: int
    offset: int


class CardUsageResponse(SQLModel):
    card_id: uuid.UUID
    window: entity.TokenLimitWindow | None = None
    since: datetime | None = None
    used: int
    limit: int | None = None


def window_start(window: entity.TokenLimitWindow, now: datetime) -> datetime:
    if window == entity.TokenLimitWindow.DAY:
        return datetime(now.year, now.month, now.day, tzinfo=timezone.utc)
    return datetime(now.year, now.month, 1, tzinfo=timezone.utc)


class UsageService:
    async def record(
        self,
        *,
        workspace_id: uuid.UUID,
        card_id: uuid.UUID,
        provider_id: uuid.UUID,
        model_id: uuid.UUID,
        tokens: dict[str, int],
        cost_usd: Decimal,
        window: entity.TokenLimitWindow | str | None = None,
        cost_source: entity.CostSource = entity.CostSource.CALCULATED,
        status: entity.UsageStatus = entity.UsageStatus.OK,
        http_status: int | None = None,
        error_code: str | None = None,
        finish_reason: str | None = None,
        streamed: bool = False,
        latency_ms: int | None = None,
        created_at: datetime | None = None,
    ) -> entity.UsageLog:
        log = entity.UsageLog(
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
        )
        await usage_engine.append(log)
        if window is not None and log.total_tokens > 0:
            cache = get_cache()
            try:
                used = await cache.get_card_usage(str(card_id))
                if used is not None:
                    await cache.set_card_usage(str(card_id), used + log.total_tokens)
            except Exception:  # noqa: BLE001
                logger.exception("card usage increment failed")
                try:
                    await cache.invalidate_card_usage(str(card_id))
                except Exception:  # noqa: BLE001
                    pass
        return log

    async def _card_tokens_used(
        self,
        db: AsyncSession,
        card: entity.Card,
        since: datetime,
        now: datetime,
    ) -> int:
        cache = get_cache()
        try:
            cached = await cache.get_card_usage(str(card.card_id))
            if cached is not None:
                return cached
        except Exception:  # noqa: BLE001
            logger.exception("card usage read failed")

        rows = await usage_engine.resolve(db, card.workspace_id, since, now)
        used = sum(row.total_tokens for row in rows if row.card_id == card.card_id)
        try:
            await cache.set_card_usage(str(card.card_id), used)
        except Exception:  # noqa: BLE001
            logger.exception("card usage fill failed")
        return used

    async def card_usage(self, db: AsyncSession, card: entity.Card) -> CardUsageResponse:
        if card.token_limit_window is None:
            return CardUsageResponse(
                card_id=card.card_id,
                used=0,
                limit=card.token_limit,
            )
        window = entity.TokenLimitWindow(card.token_limit_window)
        now = utcnow()
        since = window_start(window, now)
        used = await self._card_tokens_used(db, card, since, now)
        return CardUsageResponse(
            card_id=card.card_id,
            window=window,
            since=since,
            used=used,
            limit=card.token_limit,
        )

    async def logs(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        from_: datetime | None = None,
        to: datetime | None = None,
        card_ids: list[uuid.UUID] | None = None,
        provider_ids: list[uuid.UUID] | None = None,
        model_ids: list[uuid.UUID] | None = None,
        statuses: list[entity.UsageStatus] | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> UsageLogPageResponse:
        rows = await usage_engine.resolve(db, workspace_id, from_, to)
        if card_ids:
            card_set = set(card_ids)
            rows = [row for row in rows if row.card_id in card_set]
        if provider_ids:
            provider_set = set(provider_ids)
            rows = [row for row in rows if row.provider_id in provider_set]
        if model_ids:
            model_set = set(model_ids)
            rows = [row for row in rows if row.model_id in model_set]
        if statuses:
            status_set = set(statuses)
            rows = [row for row in rows if row.status in status_set]
        rows.sort(
            key=lambda row: (row.created_at, str(row.usage_id)),
            reverse=True,
        )
        total = len(rows)
        items = rows[offset : offset + limit]
        return UsageLogPageResponse(items=items, total=total, limit=limit, offset=offset)

    async def delete_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        await usage_engine.delete_workspace(db, workspace_id)


usage_service = UsageService()
