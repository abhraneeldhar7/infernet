from decimal import Decimal
from typing import Any

from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.schema import ModelPrice
from utils.helpers import chunks, utcnow

_TOKENS_PER_MILLION = Decimal(1_000_000)
_ZERO = Decimal("0")


def _decimal(value: Any) -> Decimal:
    if value is None:
        return _ZERO
    if isinstance(value, Decimal):
        return value
    return Decimal(str(value))


def cost_of(price: ModelPrice, tokens: dict[str, int]) -> Decimal:
    """the only place tokens become money.

    cached and cache-write tokens are already counted inside input tokens by
    every provider we support, and they are far cheaper, so they are removed
    from the billable input before the input rate applies. charging them at
    the input rate overcharges every cached request and never raises an error.

    reasoning tokens are a subset of output on openai and anthropic, so they
    are never added on top. they only get their own rate when the price row
    carries one.
    """
    input_tokens = int(tokens.get("input_tokens") or 0)
    cached_input = int(tokens.get("cached_input_tokens") or 0)
    cache_write = int(tokens.get("cache_write_tokens") or 0)
    output_tokens = int(tokens.get("output_tokens") or 0)
    reasoning = int(tokens.get("reasoning_tokens") or 0)

    billable_input = max(input_tokens - cached_input - cache_write, 0)

    total = (
        Decimal(billable_input) * _decimal(price.input_per_1m)
        + Decimal(cached_input) * _decimal(price.cached_input_per_1m)
        + Decimal(cache_write) * _decimal(price.cache_write_per_1m)
        + Decimal(output_tokens) * _decimal(price.output_per_1m)
    )

    reasoning_rate = price.reasoning_per_1m
    if reasoning_rate is not None and reasoning:
        # reasoning is normally inside output already, so replace that slice of
        # output with the reasoning rate instead of adding a second charge
        billed_reasoning = min(reasoning, output_tokens)
        total += Decimal(billed_reasoning) * (_decimal(reasoning_rate) - _decimal(price.output_per_1m))

    return (total / _TOKENS_PER_MILLION).quantize(Decimal("0.00000001"))


class PricingService:
    async def resolve_price(self, db: AsyncSession, model_id: str, provider_key: str) -> ModelPrice | None:
        """the price for a catalogue model.

        the price row is looked up by its primary key (provider_key, model_id).
        if the row exists but carries no rates, the model is unpriced.
        """
        row = await db.get(ModelPrice, (provider_key, model_id))
        if row is not None and _priced(row):
            return row
        return None

    async def upsert_prices(self, db: AsyncSession, provider_key: str, rows: list[dict]) -> int:
        """one write per provider, repeated runs overwrite instead of skipping"""
        unique: dict[str, dict] = {}
        for row in rows:
            unique.setdefault(row["model_id"], row)
        if not unique:
            return 0

        now = utcnow()
        payloads = [
            {
                "provider_key": provider_key,
                "model_id": model_id,
                "input_per_1m": row.get("input_per_1m", 0),
                "output_per_1m": row.get("output_per_1m", 0),
                "cached_input_per_1m": row.get("cached_input_per_1m", 0),
                "cache_write_per_1m": row.get("cache_write_per_1m", 0),
                "reasoning_per_1m": row.get("reasoning_per_1m"),
                "last_synced_at": now,
            }
            for model_id, row in unique.items()
        ]
        for chunk in chunks(payloads):
            statement = pg_insert(ModelPrice.__table__).values(chunk)
            statement = statement.on_conflict_do_update(
                index_elements=[ModelPrice.__table__.c.provider_key, ModelPrice.__table__.c.model_id],
                set_={
                    "input_per_1m": statement.excluded.input_per_1m,
                    "output_per_1m": statement.excluded.output_per_1m,
                    "cached_input_per_1m": statement.excluded.cached_input_per_1m,
                    "cache_write_per_1m": statement.excluded.cache_write_per_1m,
                    "reasoning_per_1m": statement.excluded.reasoning_per_1m,
                    "last_synced_at": statement.excluded.last_synced_at,
                },
            )
            await db.execute(statement)
        return len(payloads)


def _priced(row: ModelPrice) -> bool:
    return any(
        (row.input_per_1m, row.output_per_1m, row.cached_input_per_1m, row.cache_write_per_1m, row.reasoning_per_1m)
    )


pricing_service = PricingService()
