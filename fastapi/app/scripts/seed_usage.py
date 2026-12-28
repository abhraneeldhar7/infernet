import argparse
import asyncio
import random
import sys
import uuid
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import datetime, timedelta
from decimal import Decimal
from pathlib import Path

# make `app` importable when running this script directly from scripts/
ROOT = Path(__file__).resolve().parents[2]  # fastapi/
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sqlalchemy import select

from app.core.database import AsyncSessionLocal, dispose_engine
from app.core import entity
from app.core.schema import CardTable, ModelTable, UsageLogTable, UserProviderTable
from app.services.pricing_service import cost_of
from utils.helpers import utcnow

# relative traffic per UTC hour, quiet at night and busy during the day
HOUR_WEIGHTS = [1, 0.5, 0.4, 0.4, 0.5, 1, 2, 4, 7, 9, 10, 10, 9, 10, 10, 9, 8, 7, 5, 4, 3, 2, 1.5, 1]

FINISH_REASONS = ["stop", "stop", "stop", "length", "tool_calls"]

_TOKEN_FIELDS = (
    "input_tokens",
    "output_tokens",
    "cached_input_tokens",
    "reasoning_tokens",
    "cache_write_tokens",
    "audio_input_tokens",
    "audio_output_tokens",
    "image_input_tokens",
    "image_output_tokens",
    "image_count",
    "request_count",
)


@dataclass(frozen=True)
class Combo:
    workspace_id: uuid.UUID
    card_id: uuid.UUID
    provider_id: uuid.UUID
    model_id: str
    price: ModelTable | None


def _empty_tokens() -> dict[str, int]:
    return {field: 0 for field in _TOKEN_FIELDS}


def _random_tokens(rng: random.Random, model_id: str, model: ModelTable | None, partial: bool = False) -> dict[str, int]:
    limit = model.context_window if model and model.context_window else 128000
    max_input = int(min(max(limit * 0.4, 512), 24000))

    input_tokens = int(min(max(rng.lognormvariate(6.0, 1.0), 30), max_input))
    output_tokens = int(min(max(rng.lognormvariate(5.0, 0.9), 10), 4000))

    cached = int(input_tokens * rng.uniform(0.1, 0.85)) if rng.random() < 0.4 else 0
    cache_write = 0
    if rng.random() < 0.12:
        cache_write = int(input_tokens * rng.uniform(0.05, 0.3))
    cache_write = min(cache_write, input_tokens - cached)
    reasoning = int(output_tokens * rng.uniform(0.1, 0.7)) if rng.random() < 0.15 else 0

    if partial:
        output_tokens = max(1, int(output_tokens * rng.uniform(0.1, 0.5)))
        reasoning = min(reasoning, output_tokens)

    tokens = _empty_tokens()
    tokens.update(
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        cached_input_tokens=cached,
        cache_write_tokens=cache_write,
        reasoning_tokens=reasoning,
    )
    return tokens


def _cost(price: ModelTable | None, tokens: dict[str, int]) -> tuple[Decimal, entity.CostSource]:
    if price is None:
        return Decimal("0"), entity.CostSource.UNPRICED
    return cost_of(price, tokens), entity.CostSource.CALCULATED


def _build_row(rng: random.Random, combo: Combo, created_at: datetime) -> UsageLogTable:
    status = rng.choices(
        [entity.UsageStatus.OK, entity.UsageStatus.ERROR, entity.UsageStatus.ABORTED],
        weights=[92, 5, 3],
    )[0]

    if status == entity.UsageStatus.OK:
        tokens = _random_tokens(rng, combo.model_id, combo.price)
        http_status = 200
        error_code = None
        finish_reason = rng.choice(FINISH_REASONS)
        streamed = rng.random() < 0.65
        latency = int(250 + tokens["output_tokens"] * rng.uniform(3, 12) + tokens["input_tokens"] * 0.05 + rng.uniform(0, 400))
    elif status == entity.UsageStatus.ERROR:
        tokens = _empty_tokens()
        http_status = rng.choice([429, 429, 500, 502])
        error_code = "provider_unreachable" if http_status == 502 else "provider_error"
        finish_reason = None
        streamed = False
        latency = rng.randint(100, 2500)
    else:
        tokens = _random_tokens(rng, combo.model_id, combo.price, partial=True)
        http_status = 200
        error_code = "stream_interrupted"
        finish_reason = None
        streamed = True
        latency = int(500 + tokens["output_tokens"] * rng.uniform(3, 10) + rng.uniform(0, 600))

    tokens["total_tokens"] = tokens["input_tokens"] + tokens["output_tokens"]
    cost, source = _cost(combo.price, tokens)

    return UsageLogTable(
        workspace_id=combo.workspace_id,
        card_id=combo.card_id,
        provider_id=combo.provider_id,
        model_id=combo.model_id,
        status=status,
        http_status=http_status,
        error_code=error_code,
        finish_reason=finish_reason,
        streamed=streamed,
        input_tokens=tokens["input_tokens"],
        output_tokens=tokens["output_tokens"],
        cached_input_tokens=tokens["cached_input_tokens"],
        reasoning_tokens=tokens["reasoning_tokens"],
        cache_write_tokens=tokens["cache_write_tokens"],
        audio_input_tokens=0,
        audio_output_tokens=0,
        image_input_tokens=0,
        image_output_tokens=0,
        image_count=0,
        audio_seconds=0,
        video_seconds=0,
        request_count=0,
        total_tokens=tokens["total_tokens"],
        cost_usd=float(cost),
        cost_source=source,
        latency_ms=latency,
        created_at=created_at,
    )


def _timestamp_for_day(rng: random.Random, day_start: datetime, now: datetime) -> datetime | None:
    day_end = day_start + timedelta(days=1)
    if day_start >= now:
        return None

    hour = rng.choices(range(24), weights=HOUR_WEIGHTS)[0]
    ts = day_start + timedelta(
        hours=hour,
        minutes=rng.randint(0, 59),
        seconds=rng.randint(0, 59),
        microseconds=rng.randint(0, 999999),
    )

    if day_end > now and ts >= now:
        # today: keep everything in the elapsed part of the day
        elapsed_us = int((now - day_start).total_seconds() * 1_000_000)
        if elapsed_us <= 0:
            return None
        ts = day_start + timedelta(microseconds=rng.randint(0, elapsed_us - 1))
    return ts


async def _load_combos(db, workspace_id: uuid.UUID | None) -> list[Combo]:
    cards = list((await db.execute(select(CardTable))).scalars().all())
    providers = {
        provider.provider_id: provider
        for provider in (await db.execute(select(UserProviderTable))).scalars().all()
    }

    selected: list[tuple[CardTable, str, UserProviderTable]] = []
    for card in cards:
        if workspace_id is not None and card.workspace_id != workspace_id:
            continue
        for provider_id in card.allowed_provider_ids:
            provider = providers.get(provider_id)
            if provider is None or provider.workspace_id != card.workspace_id:
                continue
            models = (
                await db.execute(
                    select(ModelTable)
                    .where(
                        ModelTable.provider_key == provider.provider_key,
                        ModelTable.is_deprecated.is_(False),
                        ModelTable.model_type == "chat",
                    )
                    .order_by(ModelTable.model_id)
                )
            ).scalars().all()
            if not models:
                continue
            if card.fixed_model_id:
                model = next(
                    (item for item in models if item.model_id == card.fixed_model_id),
                    None,
                )
            else:
                model = next(
                    (
                        item
                        for item in models
                        if entity.InferenceMode(card.mode) != entity.InferenceMode.FREE
                        or (item.input_per_1m == 0 and item.output_per_1m == 0)
                    ),
                    None,
                )
            if model is not None:
                selected.append((card, model.model_id, provider))

    if not selected:
        return []

    keys = {provider.provider_key for _, _, provider in selected}
    model_ids = {model_id for _, model_id, _ in selected}
    models = {
        (model.provider_key, model.model_id): model
        for model in (
            await db.execute(
                select(ModelTable).where(ModelTable.provider_key.in_(keys), ModelTable.model_id.in_(model_ids))
            )
        )
        .scalars()
        .all()
    }

    return [
        Combo(
            workspace_id=card.workspace_id,
            card_id=card.card_id,
            provider_id=provider.provider_id,
            model_id=model_id,
            price=models.get((provider.provider_key, model_id)),
        )
        for card, model_id, provider in selected
    ]


async def seed_usage(
    days: int = 30,
    per_day: int = 12,
    workspace_id: uuid.UUID | None = None,
    seed: int | None = None,
) -> list[UsageLogTable]:
    rng = random.Random(seed)
    now = utcnow()
    start_day = (now - timedelta(days=days - 1)).replace(hour=0, minute=0, second=0, microsecond=0)

    async with AsyncSessionLocal() as db:
        combos = await _load_combos(db, workspace_id)
        if not combos:
            print("no cards with valid provider/model entries found")
            return []

        rows: list[UsageLogTable] = []
        day = start_day
        while day <= now:
            for combo in combos:
                count = rng.randint(max(1, per_day // 2), per_day)
                for _ in range(count):
                    created_at = _timestamp_for_day(rng, day, now)
                    if created_at is None:
                        continue
                    rows.append(_build_row(rng, combo, created_at))
            day += timedelta(days=1)

        db.add_all(rows)
        await db.commit()
        return rows


def _print_summary(rows: list[UsageLogTable]) -> None:
    by_combo: dict[tuple, list[UsageLogTable]] = defaultdict(list)
    for row in rows:
        by_combo[(row.workspace_id, row.card_id, row.provider_id, row.model_id)].append(row)

    print(f"inserted {len(rows)} usage rows")
    if rows:
        print(f"range: {min(r.created_at for r in rows).isoformat()} -> {max(r.created_at for r in rows).isoformat()}")
    for key, group in by_combo.items():
        workspace_id, card_id, provider_id, model_id = key
        statuses = Counter(row.status for row in group)
        total_tokens = sum(row.total_tokens for row in group)
        total_cost = sum(row.cost_usd for row in group)
        print(
            f"  ws={workspace_id} card={card_id} provider={provider_id} model={model_id}: "
            f"{len(group)} rows, {total_tokens} tokens, ${total_cost:.4f}, statuses={dict(statuses)}"
        )


async def _main() -> None:
    parser = argparse.ArgumentParser(description="Seed usage_logs with realistic test data.")
    parser.add_argument("--days", type=int, default=30, help="number of days ending today (default 30)")
    parser.add_argument("--per-day", type=int, default=12, help="max rows per day per card/model combo (default 12)")
    parser.add_argument("--workspace", type=str, default=None, help="limit to one workspace id")
    parser.add_argument("--seed", type=int, default=None, help="random seed")
    args = parser.parse_args()

    workspace_id = uuid.UUID(args.workspace) if args.workspace else None
    rows = await seed_usage(
        days=max(1, args.days),
        per_day=max(1, args.per_day),
        workspace_id=workspace_id,
        seed=args.seed,
    )
    _print_summary(rows)
    await dispose_engine()


if __name__ == "__main__":
    asyncio.run(_main())
