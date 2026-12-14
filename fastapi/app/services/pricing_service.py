from decimal import Decimal
from typing import Any

from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.schema import ModelPrice
from utils.helpers import chunks, utcnow

_TOKENS_PER_MILLION = Decimal(1000000)


def _decimal(value: Any) -> Decimal:
    if value is None:
        return Decimal("0")
    if isinstance(value, Decimal):
        return value
    return Decimal(str(value))


def _rates_for(price: ModelPrice) -> dict[str, Decimal]:
    rates = {
        "input_per_1m": _decimal(price.input_per_1m),
        "output_per_1m": _decimal(price.output_per_1m),
        "cached_input_per_1m": _decimal(price.cached_input_per_1m),
        "cache_write_per_1m": _decimal(price.cache_write_per_1m),
        "reasoning_per_1m": _decimal(price.reasoning_per_1m),
        "audio_input_token_per_1m": _decimal(price.audio_input_token_per_1m),
        "audio_output_token_per_1m": _decimal(price.audio_output_token_per_1m),
        "image_input_token_per_1m": _decimal(price.image_input_token_per_1m),
        "image_output_token_per_1m": _decimal(price.image_output_token_per_1m),
        "image_per_unit": _decimal(price.image_per_unit),
        "audio_per_second": _decimal(price.audio_per_second),
        "video_per_second": _decimal(price.video_per_second),
        "per_request": _decimal(price.per_request),
    }
    return rates


def cost_of(price: ModelPrice, tokens: dict[str, Any]) -> Decimal:
    """the only place tokens become money.

    cached and cache-write tokens are already counted inside input tokens by
    every provider we support, so they are removed from billable input first.
    reasoning tokens are a subset of output and use their own rate when present.
    extra meters are added only when the usage supplies them.
    """
    input_tokens = int(tokens.get("input_tokens") or 0)
    cached_input = int(tokens.get("cached_input_tokens") or 0)
    cache_write = int(tokens.get("cache_write_tokens") or 0)
    output_tokens = int(tokens.get("output_tokens") or 0)
    reasoning = int(tokens.get("reasoning_tokens") or 0)
    audio_input = int(tokens.get("audio_input_tokens") or 0)
    audio_output = int(tokens.get("audio_output_tokens") or 0)
    image_input = int(tokens.get("image_input_tokens") or 0)
    image_output = int(tokens.get("image_output_tokens") or 0)

    billable_input = max(input_tokens - cached_input - cache_write, 0)
    billable_output = max(output_tokens - reasoning - audio_output - image_output, 0)
    rates = _rates_for(price)

    token_total = (
        Decimal(billable_input) * rates["input_per_1m"]
        + Decimal(cached_input) * rates["cached_input_per_1m"]
        + Decimal(cache_write) * rates["cache_write_per_1m"]
        + Decimal(billable_output) * rates["output_per_1m"]
        + Decimal(reasoning) * rates["reasoning_per_1m"]
        + Decimal(audio_input) * rates["audio_input_token_per_1m"]
        + Decimal(audio_output) * rates["audio_output_token_per_1m"]
        + Decimal(image_input) * rates["image_input_token_per_1m"]
        + Decimal(image_output) * rates["image_output_token_per_1m"]
    )
    unit_total = (
        Decimal(str(tokens.get("image_count") or 0)) * _decimal(price.image_per_unit)
        + Decimal(str(tokens.get("audio_seconds") or 0)) * _decimal(price.audio_per_second)
        + Decimal(str(tokens.get("video_seconds") or 0)) * _decimal(price.video_per_second)
        + Decimal(str(tokens.get("request_count") or 0)) * _decimal(price.per_request)
    )
    return (token_total / _TOKENS_PER_MILLION + unit_total).quantize(Decimal("0.00000001"))


class PricingService:
    async def resolve_price(self, db: AsyncSession, model_id: str, provider_key: str) -> ModelPrice | None:
        """the price for a catalogue model. missing row means unpriced, not an error."""
        return await db.get(ModelPrice, (provider_key, model_id))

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
                "input_per_1m": row["input_per_1m"],
                "output_per_1m": row["output_per_1m"],
                "cached_input_per_1m": row["cached_input_per_1m"],
                "cache_write_per_1m": row["cache_write_per_1m"],
                "reasoning_per_1m": row["reasoning_per_1m"],
                "audio_input_token_per_1m": row.get("audio_input_token_per_1m") or 0,
                "audio_output_token_per_1m": row.get("audio_output_token_per_1m") or 0,
                "image_input_token_per_1m": row.get("image_input_token_per_1m") or 0,
                "image_output_token_per_1m": row.get("image_output_token_per_1m") or 0,
                "image_per_unit": row.get("image_per_unit") or 0,
                "audio_per_second": row.get("audio_per_second") or 0,
                "video_per_second": row.get("video_per_second") or 0,
                "per_request": row.get("per_request") or 0,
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
                    "audio_input_token_per_1m": statement.excluded.audio_input_token_per_1m,
                    "audio_output_token_per_1m": statement.excluded.audio_output_token_per_1m,
                    "image_input_token_per_1m": statement.excluded.image_input_token_per_1m,
                    "image_output_token_per_1m": statement.excluded.image_output_token_per_1m,
                    "image_per_unit": statement.excluded.image_per_unit,
                    "audio_per_second": statement.excluded.audio_per_second,
                    "video_per_second": statement.excluded.video_per_second,
                    "per_request": statement.excluded.per_request,
                    "last_synced_at": statement.excluded.last_synced_at,
                },
            )
            await db.execute(statement)
        return len(payloads)


pricing_service = PricingService()
