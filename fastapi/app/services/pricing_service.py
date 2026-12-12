import re
from decimal import Decimal
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.schema import Model, ModelPrice
from utils.helpers import utcnow

# a trailing date or version never changes the price. the bare digit forms are
# anchored to 8 digits so a real version like "gpt-4" survives intact.
_DATE_SUFFIX = re.compile(r"-(?:\d{4}-\d{2}-\d{2}|\d{8}|v\d+)$")
_VARIANT_SUFFIX = re.compile(r":(?:free|beta|extended|latest|preview|\d+)$")
# bedrock prefixes a region and a vendor: "us.anthropic.claude-...", "anthropic.claude-..."
_BEDROCK_PREFIX = re.compile(r"^(?:us|eu|apac|global|us-gov)\.", re.IGNORECASE)
_VENDOR_DOT_PREFIXES = frozenset(
    {"anthropic", "openai", "google", "meta", "mistral", "cohere", "amazon", "deepseek", "qwen", "moonshot"}
)

_TOKENS_PER_MILLION = Decimal(1_000_000)
_ZERO = Decimal("0")
CHUNK = 500


def match_key(model_id: str) -> str:
    """the normalized lookup form stored beside every price row.

    litellm stores some models bare ("gpt-4o"), others prefixed
    ("deepseek/deepseek-chat", "moonshot/kimi-k2.6") and bedrock style with a
    dot vendor ("anthropic.claude-3-5-sonnet-v1:0"). the vendor prefix and the
    version suffix are dropped so all three land on the same key.
    """
    key = model_id.strip().lower()
    if "/" in key:
        key = key.rsplit("/", 1)[-1]
    key = _BEDROCK_PREFIX.sub("", key)
    if "." in key:
        head, _, rest = key.partition(".")
        if head in _VENDOR_DOT_PREFIXES and rest:
            key = rest
    key = _VARIANT_SUFFIX.sub("", key)
    key = _DATE_SUFFIX.sub("", key)
    return key


def public_price(row: ModelPrice) -> dict:
    """the shape handed to the caller and frozen into a usage log"""
    return {
        "model_id": row.model_id,
        "input_per_1m": str(row.input_per_1m),
        "output_per_1m": str(row.output_per_1m),
        "cached_input_per_1m": str(row.cached_input_per_1m),
        "cache_write_per_1m": str(row.cache_write_per_1m),
        "reasoning_per_1m": str(row.reasoning_per_1m) if row.reasoning_per_1m is not None else None,
    }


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


def _chunks(items: list[dict]) -> list[list[dict]]:
    return [items[start:start + CHUNK] for start in range(0, len(items), CHUNK)]


class PricingService:
    async def resolve_price(self, db: AsyncSession, model_id: str, provider_key: str) -> ModelPrice | None:
        """the price for a catalogue model, exact family first.

        every catalogue row is our own name for the model, so the exact model
        is looked up first. only when the catalogue row is still unpriced does
        the lookup fall back to another row that normalizes to the same key,
        which is how a dated variant or a reseller label gets a price. the
        catalogue row itself ignores cheapest-match sets on purpose, so a
        model priced at zero never silently borrows another model's rate, it
        is simply unpriced.
        """
        row = await db.get(ModelPrice, (provider_key, model_id))
        if row is not None and _priced(row):
            return row

        provider = await db.get(Model, (provider_key, model_id))
        if provider is not None:
            return None

        key = match_key(model_id)
        statement = (
            select(ModelPrice)
            .where(ModelPrice.match_key == key)
            .order_by(func.length(ModelPrice.model_id).asc())
            .limit(1)
        )
        return (await db.execute(statement)).scalar_one_or_none()

    async def upsert_models(self, db: AsyncSession, provider_key: str, records: list[dict]) -> int:
        """one write per provider, repeated runs overwrite instead of skipping"""
        unique: dict[str, dict] = {}
        for record in records:
            unique.setdefault(record["model_id"], record)
        if not unique:
            return 0

        now = utcnow()
        rows = [
            {
                "provider_key": provider_key,
                "model_id": model_id,
                "display_name": record.get("display_name"),
                "context_window": record.get("context_window"),
                "max_output_tokens": record.get("max_output_tokens"),
                "output_modalities": record.get("output_modalities") or ["text"],
                "input_modalities": record.get("input_modalities") or ["text"],
                "supports_streaming": bool(record.get("supports_streaming", True)),
                "supports_tools": bool(record.get("supports_tools", False)),
                "is_deprecated": bool(record.get("is_deprecated", False)),
                "indexed_at": now,
                "created_at": now,
            }
            for model_id, record in unique.items()
        ]
        for chunk in _chunks(rows):
            statement = pg_insert(Model.__table__).values(chunk)
            statement = statement.on_conflict_do_update(
                index_elements=[Model.__table__.c.provider_key, Model.__table__.c.model_id],
                set_={
                    "display_name": statement.excluded.display_name,
                    "context_window": statement.excluded.context_window,
                    "max_output_tokens": statement.excluded.max_output_tokens,
                    "output_modalities": statement.excluded.output_modalities,
                    "input_modalities": statement.excluded.input_modalities,
                    "supports_streaming": statement.excluded.supports_streaming,
                    "supports_tools": statement.excluded.supports_tools,
                    "is_deprecated": statement.excluded.is_deprecated,
                    "indexed_at": statement.excluded.indexed_at,
                },
            )
            await db.execute(statement)
        return len(rows)

    async def upsert_prices(self, db: AsyncSession, provider_key: str, rows: list[dict]) -> int:
        """one write per provider, manual rows are never overwritten"""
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
                "match_key": match_key(model_id),
                "input_per_1m": row.get("input_per_1m", 0),
                "output_per_1m": row.get("output_per_1m", 0),
                "cached_input_per_1m": row.get("cached_input_per_1m", 0),
                "cache_write_per_1m": row.get("cache_write_per_1m", 0),
                "reasoning_per_1m": row.get("reasoning_per_1m"),
                "context_window": row.get("context_window"),
                "max_output_tokens": row.get("max_output_tokens"),
                "source": row.get("source", "litellm"),
                "last_synced_at": now,
            }
            for model_id, row in unique.items()
        ]
        for chunk in _chunks(payloads):
            statement = pg_insert(ModelPrice.__table__).values(chunk)
            statement = statement.on_conflict_do_update(
                index_elements=[ModelPrice.__table__.c.provider_key, ModelPrice.__table__.c.model_id],
                set_={
                    "match_key": statement.excluded.match_key,
                    "input_per_1m": statement.excluded.input_per_1m,
                    "output_per_1m": statement.excluded.output_per_1m,
                    "cached_input_per_1m": statement.excluded.cached_input_per_1m,
                    "cache_write_per_1m": statement.excluded.cache_write_per_1m,
                    "reasoning_per_1m": statement.excluded.reasoning_per_1m,
                    "context_window": statement.excluded.context_window,
                    "max_output_tokens": statement.excluded.max_output_tokens,
                    "source": statement.excluded.source,
                    "last_synced_at": statement.excluded.last_synced_at,
                },
                where=ModelPrice.__table__.c.source != "manual",
            )
            await db.execute(statement)
        return len(payloads)

    async def tokens_for_budget(self, price: ModelPrice, usd: float) -> int:
        """convert a usd amount into a token quota.

        a card counts its limit in tokens, so the usd a user types is turned
        into tokens once, here. the split assumes a request is mostly output
        on the expensive side, so half the money is allotted to output.
        """
        input_rate = _decimal(price.input_per_1m)
        output_rate = _decimal(price.output_per_1m)
        if output_rate <= 0 and input_rate <= 0:
            return 0

        budget = Decimal(str(usd))
        per_token_blend = (input_rate + output_rate) / Decimal(2) / _TOKENS_PER_MILLION
        if per_token_blend <= 0:
            return 0
        return int(budget / per_token_blend)


def _priced(row: ModelPrice) -> bool:
    return any(
        (row.input_per_1m, row.output_per_1m, row.cached_input_per_1m, row.cache_write_per_1m, row.reasoning_per_1m)
    )


pricing_service = PricingService()
