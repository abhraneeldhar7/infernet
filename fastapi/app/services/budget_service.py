"""admission and settlement for a card's token quota.

a card counts its limit in tokens. the usd a user types at creation was
converted to tokens once and never stored, so this module only ever compares
integers.

concurrency: spent totals come from usage_logs and never change once written,
so they are read outside the guard. the only moving number is reserved_tokens
on the card row, and the check plus the increment happen there in one
statement. two requests fighting for the last tokens cannot both win.
"""
import logging
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.tables import TABLES
from app.services import usage_service

logger = logging.getLogger(__name__)

# a reservation older than this belongs to a request that died holding it
RESERVATION_TTL = timedelta(minutes=15)

# the output guess when the request does not cap it and the card does not either
DEFAULT_OUTPUT_ESTIMATE = 1024


def _int(value) -> int:
    return int(value or 0)


class Admission:
    """the answer to can this request run, plus what to release afterwards"""

    def __init__(self, allowed: bool, reserved_tokens: int = 0, reason: str | None = None) -> None:
        self.allowed = allowed
        self.reserved_tokens = reserved_tokens
        self.reason = reason


class BudgetService:
    def estimate(self, card: dict, body: dict, last_input: int | None) -> int:
        """a token estimate for one request, deliberately generous.

        the output side is whatever the request asks for, capped by the card.
        the input side is this card's last observed prompt, which makes the
        guess self correcting after the first call, with a character count
        fallback for a card that has never run.
        """
        requested_max = _int(body.get("max_tokens") or body.get("max_completion_tokens"))
        card_cap = _int(card.get("max_output_tokens"))
        candidates = [value for value in (requested_max, card_cap) if value > 0]
        estimated_output = min(candidates) if candidates else DEFAULT_OUTPUT_ESTIMATE

        if last_input:
            estimated_input = last_input
        else:
            characters = sum(
                len(str(message.get("content") or ""))
                for message in body.get("messages") or []
                if isinstance(message, dict)
            )
            estimated_input = max(characters // 4, 1)

        return estimated_input + estimated_output

    async def limits(self, db: AsyncSession, card: dict) -> dict:
        """what this card has left today and this month, in tokens"""
        daily_quota = card.get("token_quota_daily")
        monthly_quota = card.get("token_quota_monthly")

        daily = await usage_service.usage_service.spent(db, card["card_id"], usage_service.start_of_day())
        monthly = await usage_service.usage_service.spent(db, card["card_id"], usage_service.start_of_month())

        reserved = _int(card.get("reserved_tokens"))
        daily_remaining = None if daily_quota is None else max(_int(daily_quota) - daily["tokens"] - reserved, 0)
        monthly_remaining = (
            None if monthly_quota is None else max(_int(monthly_quota) - monthly["tokens"] - reserved, 0)
        )
        remaining = [value for value in (daily_remaining, monthly_remaining) if value is not None]

        return {
            "daily_quota": daily_quota,
            "monthly_quota": monthly_quota,
            "daily_used": daily["tokens"],
            "monthly_used": monthly["tokens"],
            "daily_spent_usd": daily["cost_usd"],
            "monthly_spent_usd": monthly["cost_usd"],
            "remaining_tokens": min(remaining) if remaining else None,
            "soft_threshold_pct": _int(card.get("soft_threshold_pct")) or 80,
        }

    async def reserve(
        self,
        db: AsyncSession,
        card: dict,
        estimated_tokens: int,
    ) -> Admission:
        """check and book in one statement.

        the spent totals are immutable so they are read first. reserved_tokens
        is the only number two concurrent requests can fight over, and the
        conditional update is what makes the loser get zero rows back.
        a card with both quotas set must satisfy both.
        """
        daily_quota = card.get("token_quota_daily")
        monthly_quota = card.get("token_quota_monthly")

        if daily_quota is None and monthly_quota is None:
            return Admission(True, 0)

        daily = await usage_service.usage_service.spent(db, card["card_id"], usage_service.start_of_day())
        monthly = await usage_service.usage_service.spent(db, card["card_id"], usage_service.start_of_month())

        table = TABLES["cards"]
        conditions = [table.c.card_id == card["card_id"]]
        if daily_quota is not None:
            conditions.append(daily["tokens"] + table.c.reserved_tokens + estimated_tokens <= daily_quota)
        if monthly_quota is not None:
            conditions.append(monthly["tokens"] + table.c.reserved_tokens + estimated_tokens <= monthly_quota)

        statement = (
            table.update()
            .where(*conditions)
            .values(
                reserved_tokens=table.c.reserved_tokens + estimated_tokens,
                reserved_at=func_coalesce_now(),
            )
            .returning(table.c.reserved_tokens)
        )

        result = (await db.execute(statement)).scalar()
        if result is None:
            return Admission(False, 0, "token_quota_exceeded")

        card["reserved_tokens"] = int(result)
        return Admission(True, estimated_tokens)

    async def release(self, db: AsyncSession, card_id: uuid.UUID, reserved_tokens: int) -> None:
        """give the reservation back, whether or not the call succeeded.

        a request that fails still has to let go of its estimate or the card
        slowly starves.
        """
        if reserved_tokens <= 0:
            return
        table = TABLES["cards"]
        statement = (
            table.update()
            .where(table.c.card_id == card_id)
            .values(
                reserved_tokens=table.c.reserved_tokens - reserved_tokens,
                reserved_at=None,
            )
            .returning(table.c.reserved_tokens)
        )
        (await db.execute(statement)).scalar()

    async def sweep(self, db: AsyncSession) -> int:
        """release reservations left behind by a process that died.

        a request that never reached settle would otherwise hold its estimate
        forever, so anything older than the ttl is dropped.
        """
        table = TABLES["cards"]
        cutoff = datetime.now(timezone.utc) - RESERVATION_TTL
        statement = (
            table.update()
            .where(table.c.reserved_tokens > 0, table.c.reserved_at < cutoff)
            .values(reserved_tokens=0, reserved_at=None)
        )
        result = await db.execute(statement)
        cleared = result.rowcount or 0
        if cleared:
            logger.info("released stale reservations on %s cards", cleared)
        return cleared


def func_coalesce_now():
    """keep the oldest open reservation's age, the sweep depends on it"""
    return text("COALESCE(cards.reserved_at, now())")


budget_service = BudgetService()
