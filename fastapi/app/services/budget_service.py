import logging

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.schema import Card
from app.services import usage_service

logger = logging.getLogger(__name__)

# the output guess when the request does not cap it and the card does not either
DEFAULT_OUTPUT_ESTIMATE = 1024


def _int(value) -> int:
    return int(value or 0)


class BudgetService:
    def estimate(self, card: Card, body: dict, last_input: int | None) -> int:
        """a token estimate for one request.

        the output side is whatever the request asks for.
        the input side is this card's last observed prompt, which makes the
        guess self correcting after the first call, with a character count
        fallback for a card that has never run.
        """
        requested_max = _int(body.get("max_tokens") or body.get("max_completion_tokens"))
        estimated_output = requested_max if requested_max > 0 else DEFAULT_OUTPUT_ESTIMATE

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

    async def limits(self, db: AsyncSession, card: Card) -> dict:
        """what this card has left, in tokens"""
        limit = _int(card.token_limit)
        window = card.token_limit_window

        if window == "day":
            since = usage_service.start_of_day()
        elif window == "month":
            since = usage_service.start_of_month()
        else:
            since = None  # null = permanent, all-time

        spent = await usage_service.usage_service.spent(db, card.card_id, since)
        remaining = None if limit is None else max(limit - spent["tokens"], 0)

        return {
            "token_limit": limit,
            "token_limit_window": window,
            "used": spent["tokens"],
            "spent_usd": spent["cost_usd"],
            "remaining_tokens": remaining,
        }


budget_service = BudgetService()
