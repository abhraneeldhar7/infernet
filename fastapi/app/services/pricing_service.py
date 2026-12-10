"""the rate card.

prices arrive from the daily litellm sync into model_prices. this module owns
two things and nothing else: turning a model id into a price row, and turning
tokens into money. every cost in the system goes through cost_of, so a second
copy of this arithmetic anywhere is a bug.
"""
import re
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.tables import TABLES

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


def public_price(row: dict) -> dict:
    """the shape handed to the caller and frozen into a usage log"""
    return {
        "model_id": row["model_id"],
        "input_per_1m": str(row["input_per_1m"]),
        "output_per_1m": str(row["output_per_1m"]),
        "cached_input_per_1m": str(row["cached_input_per_1m"]),
        "cache_write_per_1m": str(row["cache_write_per_1m"]),
        "reasoning_per_1m": str(row["reasoning_per_1m"]) if row["reasoning_per_1m"] is not None else None,
    }


def _decimal(value: Any) -> Decimal:
    if value is None:
        return _ZERO
    if isinstance(value, Decimal):
        return value
    return Decimal(str(value))


def cost_of(price: dict, tokens: dict[str, int]) -> Decimal:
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
        Decimal(billable_input) * _decimal(price.get("input_per_1m"))
        + Decimal(cached_input) * _decimal(price.get("cached_input_per_1m"))
        + Decimal(cache_write) * _decimal(price.get("cache_write_per_1m"))
        + Decimal(output_tokens) * _decimal(price.get("output_per_1m"))
    )

    reasoning_rate = price.get("reasoning_per_1m")
    if reasoning_rate is not None and reasoning:
        # reasoning is normally inside output already, so replace that slice of
        # output with the reasoning rate instead of adding a second charge
        billed_reasoning = min(reasoning, output_tokens)
        total += Decimal(billed_reasoning) * (_decimal(reasoning_rate) - _decimal(price.get("output_per_1m")))

    return (total / _TOKENS_PER_MILLION).quantize(Decimal("0.00000001"))


class PricingService:
    async def resolve_price(
        self,
        db: AsyncSession,
        model_id: str,
        provider_key: str | None = None,
    ) -> dict | None:
        """the price row for a model, or None when it is not priced.

        exact provider match wins, then any provider offering the same model,
        because the same underlying model costs the same whoever resells it.
        within a match set the shortest model id wins, so an undated
        "gpt-4o" is preferred over a dated "gpt-4o-2024-08-06" when both
        normalize to the same key.
        """
        table = TABLES["model_prices"]
        key = match_key(model_id)
        order = func.length(table.c.model_id).asc()

        if provider_key:
            result = await db.execute(
                select(table)
                .where(table.c.provider_key == provider_key, table.c.match_key == key)
                .order_by(order)
                .limit(1)
            )
            row = result.mappings().first()
            if row:
                return dict(row)

        result = await db.execute(
            select(table).where(table.c.match_key == key).order_by(order).limit(1)
        )
        row = result.mappings().first()
        return dict(row) if row else None

    async def save_price(self, db: AsyncSession, values: dict) -> dict:
        """insert or update one price row, skipping manual overrides"""
        table = TABLES["model_prices"]
        key = match_key(values["model_id"])
        existing = await db.execute(
            select(table).where(
                table.c.provider_key == values["provider_key"],
                table.c.model_id == values["model_id"],
            )
        )
        row = existing.mappings().first()

        payload = {
            "provider_key": values["provider_key"],
            "model_id": values["model_id"],
            "match_key": key,
            "input_per_1m": values.get("input_per_1m", 0),
            "output_per_1m": values.get("output_per_1m", 0),
            "cached_input_per_1m": values.get("cached_input_per_1m", 0),
            "cache_write_per_1m": values.get("cache_write_per_1m", 0),
            "reasoning_per_1m": values.get("reasoning_per_1m"),
            "context_window": values.get("context_window"),
            "max_output_tokens": values.get("max_output_tokens"),
            "source": values.get("source", "litellm"),
            "last_synced_at": datetime.now(timezone.utc),
        }

        if row is None:
            await db.execute(table.insert().values(payload))
        elif row["source"] != "manual":
            await db.execute(
                table.update()
                .where(table.c.provider_key == payload["provider_key"], table.c.model_id == payload["model_id"])
                .values(**payload)
            )
        return payload

    async def bulk_upsert(self, db: AsyncSession, rows: list[dict]) -> int:
        """write many price rows in a few statements.

        the sync pushes several thousand models over a remote connection, so
        one statement per row would take minutes. this upserts in chunks and
        leaves manual overrides alone.
        """
        table = TABLES["model_prices"]
        if not rows:
            return 0

        now = datetime.now(timezone.utc)
        payloads = [
            {
                "provider_key": row["provider_key"],
                "model_id": row["model_id"],
                "match_key": match_key(row["model_id"]),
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
            for row in rows
        ]

        from sqlalchemy.dialects.postgresql import insert as pg_insert

        # the same model reaches us several times (bare, dated, bedrock and
        # reseller variants all share one provider_key + model_id). postgres
        # will not update the same row twice in one statement, so keep the
        # first and drop the rest before the row ever reaches the database.
        unique: dict[tuple[str, str], dict] = {}
        for payload in payloads:
            unique.setdefault((payload["provider_key"], payload["model_id"]), payload)
        payloads = list(unique.values())

        written = 0
        chunk_size = 500
        for start in range(0, len(payloads), chunk_size):
            chunk = payloads[start:start + chunk_size]
            statement = pg_insert(table).values(chunk)
            statement = statement.on_conflict_do_update(
                index_elements=[table.c.provider_key, table.c.model_id],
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
                # a hand written row must survive every sync
                where=table.c.source != "manual",
            )
            await db.execute(statement)
            written += len(chunk)
        return written

    def tokens_for_budget(self, price: dict, usd: float) -> int:
        """convert a usd amount into a token quota.

        a card counts its limit in tokens, so the usd a user types is turned
        into tokens once, here. the split assumes a request is mostly output
        on the expensive side, so half the money is allotted to output.
        """
        input_rate = _decimal(price.get("input_per_1m"))
        output_rate = _decimal(price.get("output_per_1m"))
        if output_rate <= 0 and input_rate <= 0:
            return 0

        budget = Decimal(str(usd))
        per_token_blend = (input_rate + output_rate) / Decimal(2) / _TOKENS_PER_MILLION
        if per_token_blend <= 0:
            return 0
        return int(budget / per_token_blend)


pricing_service = PricingService()
