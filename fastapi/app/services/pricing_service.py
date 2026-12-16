from decimal import Decimal
from typing import Any

from sqlalchemy import Numeric, String, column, update, values
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import get_cache
from app.core.schema import Model
from app.services.model_service import model_service
from utils.helpers import chunks, utcnow

_TOKENS_PER_MILLION = Decimal(1000000)

_PRICE_COLUMNS = (
    "input_per_1m",
    "output_per_1m",
    "cached_input_per_1m",
    "cache_write_per_1m",
    "reasoning_per_1m",
    "audio_input_token_per_1m",
    "audio_output_token_per_1m",
    "image_input_token_per_1m",
    "image_output_token_per_1m",
    "image_per_unit",
    "audio_per_second",
    "video_per_second",
    "per_request",
)


def _bulk_price_update(provider_key: str, rows: list[dict], now: Any) -> Any:
    """one UPDATE ... FROM (VALUES ...) per chunk instead of one UPDATE per row"""
    prices = values(
        column("model_id", String(200)),
        *(column(name, Numeric(18, 8)) for name in _PRICE_COLUMNS),
        name="v",
    ).data(
        [
            (row["model_id"], *((row.get(name) or 0) for name in _PRICE_COLUMNS))
            for row in rows
        ]
    )
    return (
        update(Model)
        .where(Model.provider_key == provider_key, Model.model_id == prices.c.model_id)
        .values(
            **{name: prices.c[name] for name in _PRICE_COLUMNS},
            last_synced_price_at=now,
        )
        .execution_options(synchronize_session=False)
    )


def _decimal(value: Any) -> Decimal:
    if value is None:
        return Decimal("0")
    if isinstance(value, Decimal):
        return value
    return Decimal(str(value))


def _rates_for(price: Model) -> dict[str, Decimal]:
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


def cost_of(price: Model, tokens: dict[str, Any]) -> Decimal:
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
    async def resolve_price(self, db: AsyncSession, model_id: str, provider_key: str) -> Model | None:
        """the price for a catalogue model. missing row means unpriced, not an error."""
        return await model_service.get(db, provider_key, model_id)

    async def upsert_prices(self, db: AsyncSession, provider_key: str, rows: list[dict]) -> int:
        """update price columns on existing catalog models only"""
        unique: dict[str, dict] = {}
        for row in rows:
            unique.setdefault(row["model_id"], row)
        if not unique:
            return 0

        now = utcnow()
        updated = 0
        for chunk in chunks(list(unique.values())):
            result = await db.execute(_bulk_price_update(provider_key, chunk, now))
            updated += result.rowcount or 0
        if updated:
            cache = get_cache()
            await cache.invalidate_models(provider_key, unique)
            await cache.invalidate_providers_catalog()
        return updated


pricing_service = PricingService()
