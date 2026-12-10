"""the usage ledger. append only, one row per gateway request.

nothing here updates a row. a correction is a new row. every read is an
aggregate over created_at, so a dashboard never has to trust a counter.
"""
import json
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entities import CostSource, UsageLog, UsageStatus
from app.models.tables import TABLES
from app.repositories.entities import UsageLogRepository

usage_log_repository = UsageLogRepository()

# the ranges the api accepts. a free form date picker is not worth the query
# builder, these four cover every screen the product needs.
RANGES: dict[str, timedelta | None] = {
    "1h": timedelta(hours=1),
    "today": None,
    "7d": timedelta(days=7),
    "30d": timedelta(days=30),
}


def start_of_day(now: datetime | None = None) -> datetime:
    now = now or datetime.now(timezone.utc)
    return now.replace(hour=0, minute=0, second=0, microsecond=0)


def start_of_month(now: datetime | None = None) -> datetime:
    now = now or datetime.now(timezone.utc)
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def range_start(name: str, now: datetime | None = None) -> datetime:
    """the lower bound of a named range. unknown names fall back to today."""
    now = now or datetime.now(timezone.utc)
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
    ) -> dict:
        """write one ledger row. the caller owns the transaction.

        created_at is the moment the call started, not the moment it settled,
        so a slow request lands in the window it actually belonged to.
        """
        entity = UsageLog(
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
            created_at=created_at or datetime.now(timezone.utc),
        )
        return await usage_log_repository.create(db, entity.model_dump())

    async def spent(
        self,
        db: AsyncSession,
        card_id: uuid.UUID,
        since: datetime,
    ) -> dict[str, Decimal | int]:
        """tokens and money this card has spent since a moment.

        the card id is indexed with created_at, so this is one index scan.
        limit_blocked rows are zero cost and are included on purpose: a
        blocked request still counts as a request.
        """
        table = TABLES["usage_logs"]
        statement = select(
            func.coalesce(func.sum(table.c.cost_usd), 0),
            func.coalesce(func.sum(table.c.total_tokens), 0),
            func.count(),
        ).where(table.c.card_id == card_id, table.c.created_at >= since)
        row = (await db.execute(statement)).one()
        return {
            "cost_usd": Decimal(str(row[0] or 0)),
            "tokens": int(row[1] or 0),
            "requests": int(row[2] or 0),
        }

    async def summary(
        self,
        db: AsyncSession,
        card_id: uuid.UUID,
        range_name: str,
    ) -> dict:
        """totals over one named range, for the card usage screen"""
        table = TABLES["usage_logs"]
        since = range_start(range_name)
        statement = (
            select(
                func.coalesce(func.sum(table.c.cost_usd), 0),
                func.coalesce(func.sum(table.c.total_tokens), 0),
                func.coalesce(func.sum(table.c.input_tokens), 0),
                func.coalesce(func.sum(table.c.output_tokens), 0),
                func.coalesce(func.sum(table.c.cached_input_tokens), 0),
                func.coalesce(func.sum(table.c.reasoning_tokens), 0),
                func.count(),
            )
            .where(table.c.card_id == card_id, table.c.created_at >= since)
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
        card_id: uuid.UUID,
        range_name: str,
        limit: int = 50,
    ) -> list[dict]:
        """the recent request log. never includes prompt or response text."""
        table = TABLES["usage_logs"]
        statement = (
            select(table)
            .where(table.c.card_id == card_id, table.c.created_at >= range_start(range_name))
            .order_by(table.c.created_at.desc())
            .limit(max(1, min(limit, 200)))
        )
        rows = await db.execute(statement)
        result = []
        for row in rows.mappings().all():
            item = dict(row)
            price = item.pop("price_snapshot", None)
            item["price_snapshot"] = json.loads(price) if price else None
            result.append(item)
        return result

    async def last_input_tokens(self, db: AsyncSession, card_id: uuid.UUID) -> int | None:
        """input size of this card's most recent real request.

        the admission estimate uses it so the guess self corrects after the
        first call instead of staying a constant fudge factor forever.
        """
        table = TABLES["usage_logs"]
        statement = (
            select(table.c.input_tokens)
            .where(table.c.card_id == card_id, table.c.input_tokens > 0)
            .order_by(table.c.created_at.desc())
            .limit(1)
        )
        value = (await db.execute(statement)).scalar()
        return int(value) if value else None


usage_service = UsageService()
