import json
from contextlib import AsyncExitStack
from pathlib import Path
from typing import Any

import httpx
from sqlalchemy import select

from app.core.database import AsyncSessionLocal, dispose_engine
from app.core.schema import Model
from app.providers.providers import PROVIDERS, Provider
from app.scripts.litellm_source import fetch_litellm, price_rows as litellm_price_rows
from app.services.pricing_service import pricing_service
from utils.helpers import utcnow

TIMEOUT = 120.0
OUTPUT_DIR = Path(__file__).resolve().parent / "output"
PUBLIC_PRICE_PROVIDERS = {"openrouter", "vercel"}


async def sync_prices(local: bool = True) -> dict[str, int]:
    """fetch one source per provider and write the rows that match the catalog."""
    written: dict[str, int] = {}
    report: list[tuple[str, list[dict], str | None]] = []

    async with AsyncExitStack() as stack:
        client = await stack.enter_async_context(httpx.AsyncClient(timeout=TIMEOUT))
        db = await stack.enter_async_context(AsyncSessionLocal())
        catalog = await _catalog(db)
        litellm_raw = None
        if any(provider.key not in PUBLIC_PRICE_PROVIDERS and catalog.get(provider.key) for provider in PROVIDERS.values()):
            try:
                litellm_raw = await fetch_litellm(client)
            except Exception:  # noqa: BLE001, keep providers with public prices alive
                litellm_raw = None

        for provider in PROVIDERS.values():
            try:
                rows = await _provider_prices(client, provider, catalog.get(provider.key, set()), litellm_raw)
                if local:
                    report.append((provider.key, rows, None))
                    written[provider.key] = len(rows)
                else:
                    written[provider.key] = await pricing_service.upsert_prices(db, provider.key, rows)
                    await db.commit()
            except Exception as exc:  # noqa: BLE001, one provider down must not stop the rest
                if local:
                    report.append((provider.key, [], str(exc)))
                else:
                    await db.rollback()
                written[provider.key] = 0

    if local:
        _write_report(report)
    await dispose_engine()
    return written


async def _catalog(db) -> dict[str, set[str]]:
    statement = select(Model.provider_key, Model.model_id).where(Model.is_deprecated.is_(False))
    result: dict[str, set[str]] = {}
    for provider_key, model_id in (await db.execute(statement)).all():
        result.setdefault(provider_key, set()).add(model_id)
    return result


async def _provider_prices(
    client: httpx.AsyncClient,
    provider: Provider,
    catalog_ids: set[str],
    litellm_raw: dict[str, Any] | None,
) -> list[dict]:
    if not catalog_ids:
        return []
    if provider.key in PUBLIC_PRICE_PROVIDERS:
        if provider.models_url is None:
            return []
        response = await client.get(provider.models_url)
        response.raise_for_status()
        if provider.key == "openrouter":
            return _openrouter_prices(response.json(), catalog_ids)
        return _vercel_prices(response.json(), catalog_ids)
    if litellm_raw is None:
        return []
    return litellm_price_rows(litellm_raw, provider.key, catalog_ids)


def _openrouter_prices(payload: dict, catalog_ids: set[str]) -> list[dict]:
    rows: dict[str, dict] = {}
    for item in payload.get("data") or []:
        if not isinstance(item, dict) or item.get("id") not in catalog_ids:
            continue
        pricing = item.get("pricing")
        if not isinstance(pricing, dict):
            continue
        row = _openrouter_row(item["id"], pricing)
        if row is not None:
            rows.setdefault(item["id"], row)
    return list(rows.values())


def _openrouter_row(model_id: str, pricing: dict) -> dict | None:
    output_per_1m = _per_million(pricing.get("completion"))
    reasoning_per_1m = _per_million(pricing.get("internal_reasoning"))
    if reasoning_per_1m is None:
        reasoning_per_1m = output_per_1m
    row = {
        "model_id": model_id,
        "input_per_1m": _per_million(pricing.get("prompt")),
        "output_per_1m": output_per_1m,
        "cached_input_per_1m": _per_million(pricing.get("input_cache_read")),
        "cache_write_per_1m": _per_million(pricing.get("input_cache_write")),
        "reasoning_per_1m": reasoning_per_1m,
        "audio_input_token_per_1m": _per_million(pricing.get("audio")),
        "audio_output_token_per_1m": _per_million(pricing.get("audio_output")),
        "image_input_token_per_1m": _per_million(pricing.get("image")),
        "image_output_token_per_1m": _per_million(pricing.get("image_output")),
        "image_per_unit": None,
        "audio_per_second": None,
        "video_per_second": None,
        "per_request": _number(pricing.get("request")),
    }
    if all(value is None for key, value in row.items() if key != "model_id"):
        return None
    return row


def _vercel_prices(payload: dict, catalog_ids: set[str]) -> list[dict]:
    rows: dict[str, dict] = {}
    for item in payload.get("data") or []:
        if not isinstance(item, dict) or item.get("id") not in catalog_ids:
            continue
        pricing = item.get("pricing")
        if not isinstance(pricing, dict):
            continue
        row = _vercel_row(item["id"], pricing)
        if row is not None:
            rows.setdefault(item["id"], row)
    return list(rows.values())


def _list_cost(entries: object, key: str) -> float | None:
    """first entry of a tiered price list, e.g. lowest resolution or default size"""
    if not isinstance(entries, list):
        return None
    for entry in entries:
        if isinstance(entry, dict):
            value = _number(entry.get(key))
            if value is not None:
                return value
    return None


def _vercel_row(model_id: str, pricing: dict) -> dict | None:
    output_per_1m = _per_million(pricing.get("output"))
    reasoning_per_1m = _per_million(pricing.get("reasoning"))
    if reasoning_per_1m is None:
        reasoning_per_1m = output_per_1m
    image_per_unit = _number(pricing.get("image"))
    if image_per_unit is None:
        image_per_unit = _list_cost(pricing.get("image_dimension_quality_pricing"), "cost")
    row = {
        "model_id": model_id,
        "input_per_1m": _per_million(pricing.get("input")),
        "output_per_1m": output_per_1m,
        "cached_input_per_1m": _per_million(pricing.get("input_cache_read")),
        "cache_write_per_1m": _per_million(pricing.get("input_cache_write")),
        "reasoning_per_1m": reasoning_per_1m,
        "audio_input_token_per_1m": _per_million(pricing.get("audio_input_token_cost")),
        "audio_output_token_per_1m": _per_million(pricing.get("audio_output_token_cost")),
        "image_input_token_per_1m": None,
        "image_output_token_per_1m": None,
        "image_per_unit": image_per_unit,
        "audio_per_second": _number(pricing.get("speech_output_cost_per_second")),
        "video_per_second": _list_cost(pricing.get("video_duration_pricing"), "cost_per_second"),
        "per_request": _number(pricing.get("request")),
    }
    if all(value is None for key, value in row.items() if key != "model_id"):
        return None
    return row


def _per_million(value: Any) -> float | None:
    number = _number(value)
    return round(number * 1_000_000, 8) if number is not None else None


def _number(value: Any) -> float | None:
    try:
        return float(value) if value is not None else None
    except (TypeError, ValueError):
        return None


def _money(value: float | None) -> str:
    if value is None:
        return "-"
    return f"{value:.6f}"


def _write_report(report: list[tuple[str, list[dict], str | None]]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    now = utcnow().isoformat()
    lines = ["# Prices", ""]
    total = 0
    for provider_key, rows, error in report:
        if error:
            lines.extend([f"- {provider_key}: ERROR - {error}", ""])
            continue
        total += len(rows)
        lines.append(f"## {provider_key} ({len(rows)} models)")
        lines.append("")
        lines.append(
            "| provider_key | model_id | input_per_1m | output_per_1m | cached_input_per_1m | cache_write_per_1m | reasoning_per_1m | extra_fields | last_synced_price_at |"
        )
        lines.append("|---|---|---|---|---|---|---|---|---|")
        for row in sorted(rows, key=lambda item: item["model_id"]):
            extra = {
                key: value
                for key, value in row.items()
                if key not in ("model_id", "input_per_1m", "output_per_1m", "cached_input_per_1m", "cache_write_per_1m", "reasoning_per_1m") and value
            }
            lines.append(
                f"| {provider_key} | {row['model_id']} | {_money(row.get('input_per_1m'))} | {_money(row.get('output_per_1m'))} | {_money(row.get('cached_input_per_1m'))} | {_money(row.get('cache_write_per_1m'))} | {_money(row.get('reasoning_per_1m'))} | {json.dumps(extra, separators=(',', ':'))} | {now} |"
            )
        lines.append("")
    lines.append(f"Total: {total} model prices")

    (OUTPUT_DIR / "prices.md").write_text("\n".join(lines))
    print(f"wrote {OUTPUT_DIR / 'prices.md'}")
