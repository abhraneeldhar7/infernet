"""sync the rate card from litellm's public cost map

    python scripts/sync_prices.py

litellm publishes one json file of per token prices for several thousand
models. it is fetched once and written into model_prices, which is what the
gateway reads. nothing here runs on the request path.

prices move on the scale of weeks, so a failed run costs one day of staleness
and the next run fixes it. no retries, no sync log, no alerting.
"""
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import asyncio  # noqa: E402

import httpx  # noqa: E402

SOURCE_URL = "https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json"

# litellm prefixes its keys with a vendor. only these map to a provider we
# actually connect, everything else is a reseller we never call directly.
KNOWN_PREFIXES = {
    "openai", "anthropic", "deepseek", "moonshot", "dashscope",
    "openrouter", "vercel_ai_gateway", "google", "gemini",
}

CHAT_MODES = {"chat", "completion"}


def _family(provider_key: str, model_id: str) -> str:
    """openai and anthropic entries are stored bare, so the vendor is guessed"""
    if provider_key:
        return provider_key
    lowered = model_id.lower()
    if lowered.startswith(("gpt-", "o1", "o3", "o4", "text-embedding", "davinci")):
        return "openai"
    if lowered.startswith("claude"):
        return "anthropic"
    if lowered.startswith("deepseek"):
        return "deepseek"
    if lowered.startswith("kimi"):
        return "kimi"
    if lowered.startswith("qwen"):
        return "qwen"
    if lowered.startswith("gemini"):
        return "google"
    return "unknown"


def _to_per_million(value) -> float:
    """litellm stores per token, we store per million"""
    try:
        return float(value or 0) * 1_000_000
    except (TypeError, ValueError):
        return 0.0


def parse_entry(key: str, entry: dict) -> dict | None:
    """one litellm record turned into a model_prices row, or None to skip"""
    if not isinstance(entry, dict):
        return None
    if entry.get("mode") not in CHAT_MODES:
        return None
    if entry.get("input_cost_per_token") is None and entry.get("output_cost_per_token") is None:
        return None

    prefix, _, bare = key.partition("/")
    provider_key = prefix if prefix in KNOWN_PREFIXES else ""
    model_id = bare if provider_key else key
    if not model_id:
        return None

    family = _family(provider_key, model_id)
    # resellers we never call directly (aiand/, gmi/, aihubmix/ and hundreds
    # more) would otherwise fill the table with rows nothing can ever match
    if family == "unknown":
        return None

    return {
        "provider_key": family,
        "model_id": model_id,
        "input_per_1m": _to_per_million(entry.get("input_cost_per_token")),
        "output_per_1m": _to_per_million(entry.get("output_cost_per_token")),
        "cached_input_per_1m": _to_per_million(entry.get("cache_read_input_token_cost")),
        "cache_write_per_1m": _to_per_million(entry.get("cache_creation_input_token_cost")),
        "reasoning_per_1m": (
            _to_per_million(entry["output_cost_per_reasoning_token"])
            if entry.get("output_cost_per_reasoning_token")
            else None
        ),
        "context_window": entry.get("max_input_tokens"),
        "max_output_tokens": entry.get("max_output_tokens"),
        "source": "litellm",
    }


async def sync() -> dict:
    from app.core.database import AsyncSessionLocal, dispose_engine
    from app.services.pricing_service import pricing_service

    async with httpx.AsyncClient(timeout=120.0) as client:
        response = await client.get(SOURCE_URL)
        response.raise_for_status()
        raw = response.json()

    rows = []
    skipped = 0
    for key, entry in raw.items():
        row = parse_entry(key, entry)
        if row is None:
            skipped += 1
            continue
        rows.append(row)

    async with AsyncSessionLocal() as db:
        written = await pricing_service.bulk_upsert(db, rows)
        await db.commit()

    await dispose_engine()
    return {"written": written, "skipped": skipped, "total": len(raw)}


def main() -> None:
    result = asyncio.run(sync())
    print(f"[ok] {result['written']} prices written, {result['skipped']} skipped, {result['total']} entries")


if __name__ == "__main__":
    main()
