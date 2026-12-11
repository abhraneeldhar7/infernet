import httpx
from pathlib import Path

from app.core.database import AsyncSessionLocal, dispose_engine
from app.providers.providers import provider_for_model
from app.services.pricing_service import pricing_service

SOURCE_URL = "https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json"
CHAT_MODES = {"chat", "completion"}
TIMEOUT = 120.0
OUTPUT_DIR = Path(__file__).resolve().parent / "output"


def _per_million(value) -> float:
    try:
        return float(value or 0) * 1_000_000
    except (TypeError, ValueError):
        return 0.0


def parse_entry(key: str, entry: dict) -> tuple[str, dict] | None:
    """one litellm record as (provider_key, price row), or None to skip"""
    if not isinstance(entry, dict) or entry.get("mode") not in CHAT_MODES:
        return None
    if entry.get("input_cost_per_token") is None and entry.get("output_cost_per_token") is None:
        return None
    # litellm prefixes provider labels with a slash (anthropic/, gemini/, ...).
    # the slash prefix is a gateway label, the prefix we accept is the model id.
    model_id = key.rsplit("/", 1)[-1]
    if not model_id:
        return None

    provider_key = provider_for_model(model_id)
    if provider_key is None:
        return None

    return provider_key, {
        "model_id": model_id,
        "input_per_1m": _per_million(entry.get("input_cost_per_token")),
        "output_per_1m": _per_million(entry.get("output_cost_per_token")),
        "cached_input_per_1m": _per_million(entry.get("cache_read_input_token_cost")),
        "cache_write_per_1m": _per_million(entry.get("cache_creation_input_token_cost")),
        "reasoning_per_1m": (
            _per_million(entry["output_cost_per_reasoning_token"])
            if entry.get("output_cost_per_reasoning_token")
            else None
        ),
        "context_window": entry.get("max_input_tokens"),
        "max_output_tokens": entry.get("max_output_tokens"),
        "source": "litellm",
    }


async def sync_prices(local: bool = True) -> dict[str, int]:
    """fetch the litellm rate list and write one chunk per provider"""
    if local:
        return await _sync_prices_local()

    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        response = await client.get(SOURCE_URL)
        response.raise_for_status()
        raw = response.json()

    grouped: dict[str, dict[str, dict]] = {}
    for key, entry in raw.items():
        parsed = parse_entry(key, entry)
        if parsed is None:
            continue
        provider_key, row = parsed
        grouped.setdefault(provider_key, {}).setdefault(row["model_id"], row)

    written: dict[str, int] = {}
    async with AsyncSessionLocal() as db:
        for provider_key, rows in grouped.items():
            written[provider_key] = await pricing_service.upsert_prices(db, provider_key, list(rows.values()))
            await db.commit()

    await dispose_engine()
    return written


async def _sync_prices_local() -> dict[str, int]:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        response = await client.get(SOURCE_URL)
        response.raise_for_status()
        raw = response.json()

    grouped: dict[str, dict[str, dict]] = {}
    for key, entry in raw.items():
        parsed = parse_entry(key, entry)
        if parsed is None:
            continue
        provider_key, row = parsed
        grouped.setdefault(provider_key, {}).setdefault(row["model_id"], row)

    lines = ["# Prices", ""]
    total = 0
    for provider_key, rows in grouped.items():
        lines.append(f"- {provider_key}: {len(rows)} models")
        total += len(rows)
    lines.append("")
    lines.append(f"Total: {total} model prices")

    (OUTPUT_DIR / "prices.md").write_text("\n".join(lines))
    print(f"wrote {OUTPUT_DIR / 'prices.md'}")
    for provider_key, rows in grouped.items():
        print(f"  {provider_key}: {len(rows)} models")

    return {k: len(v) for k, v in grouped.items()}
