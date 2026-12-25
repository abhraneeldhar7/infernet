import json
from dataclasses import dataclass
from pathlib import Path

import httpx
from sqlalchemy import update

from app.core.cache import get_cache
from app.core.database import AsyncSessionLocal, dispose_engine
from app.core.entity import MODEL_PRICE_FIELDS
from app.core.schema import ModelTable
from app.providers.providers import PROVIDERS, Provider, normalise
from app.scripts import litellm_source
from app.services.model_service import model_service
from app.services.pricing_service import pricing_service
from utils.helpers import utcnow

TIMEOUT = 60.0
OUTPUT_DIR = Path(__file__).resolve().parent / "output"


@dataclass(frozen=True)
class SyncResult:
    provider_key: str
    models: int
    prices: int
    error: str | None = None


async def sync_models_catalogue(local: bool = True) -> list[SyncResult]:
    """fetch provider catalogues, fill missing facts from litellm, then upsert models and prices."""
    results: list[SyncResult] = []
    report: list[tuple[str, list[dict], str | None]] = []

    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        litellm = await _load_litellm(client)
        async with AsyncSessionLocal() as db:
            for provider in PROVIDERS.values():
                try:
                    records = await _fetch_records(client, provider)
                    _apply_fallback(records, litellm.get(provider.key, {}))
                    if local:
                        report.append((provider.key, records, None))
                        results.append(SyncResult(provider.key, len(records), _priced(records)))
                    else:
                        models = await model_service.upsert_models(db, provider.key, records)
                        prices = await pricing_service.upsert_prices(db, provider.key, records)
                        await _deprecate_missing(db, provider.key, records)
                        await db.commit()
                        results.append(SyncResult(provider.key, models, prices))
                except Exception as exc:  # one provider down must not stop the rest
                    if not local:
                        await db.rollback()
                    report.append((provider.key, [], str(exc)))
                    results.append(SyncResult(provider.key, 0, 0, str(exc)))

    if local:
        _write_reports(report)
    else:
        await dispose_engine()
    return results


async def _load_litellm(client: httpx.AsyncClient) -> dict[str, dict[str, dict]]:
    try:
        return litellm_source.records(await litellm_source.fetch(client))
    except Exception:  # litellm is optional enrichment
        return {}


async def _fetch_records(client: httpx.AsyncClient, provider: Provider) -> list[dict]:
    headers, params = provider.models_request()
    response = await client.get(
        provider.models_url,
        headers=headers or None,
        params=params or None,
    )
    response.raise_for_status()
    payload = response.json()
    items = payload.get("data") if isinstance(payload, dict) else None
    if items is None and isinstance(payload, dict):
        items = payload.get("models")

    records: list[dict] = []
    for item in items or []:
        if not isinstance(item, dict):
            continue
        record = normalise(provider.key, item)
        if record is not None:
            records.append(record)
    if not records:
        raise RuntimeError("no models returned")
    return records


def _apply_fallback(records: list[dict], fallback: dict[str, dict]) -> None:
    for record in records:
        extra = fallback.get(record["model_id"], {})
        for field in (
            "model_type",
            "context_window",
            "max_output_tokens",
            "input_modalities",
            "output_modalities",
        ):
            if not record.get(field) and extra.get(field):
                record[field] = extra[field]
        if not record.get("supports_tools") and extra.get("supports_tools"):
            record["supports_tools"] = True
        for field in MODEL_PRICE_FIELDS:
            if record.get(field) is None and extra.get(field) is not None:
                record[field] = extra[field]
        record["model_type"] = record.get("model_type") or "chat"
        record["input_modalities"] = record.get("input_modalities") or ["text"]
        record["output_modalities"] = record.get("output_modalities") or ["text"]


def _priced(records: list[dict]) -> int:
    return sum(
        1 for record in records if any(record.get(field) is not None for field in MODEL_PRICE_FIELDS)
    )


async def _deprecate_missing(db, provider_key: str, records: list[dict]) -> None:
    returned = {record["model_id"] for record in records}
    existing = await model_service.list_for_provider(db, provider_key)
    missing = [model.model_id for model in existing if model.model_id not in returned]
    if not missing:
        return
    await db.execute(
        update(ModelTable)
        .where(ModelTable.provider_key == provider_key, ModelTable.model_id.in_(missing))
        .values(is_deprecated=True)
    )
    await get_cache().invalidate_models(provider_key, missing)


def _write_reports(report: list[tuple[str, list[dict], str | None]]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    now = utcnow().isoformat()

    model_lines = ["# Models", ""]
    price_lines = ["# Prices", ""]
    total_models = 0
    total_prices = 0

    for provider_key, records, error in report:
        if error:
            model_lines.append(f"- {provider_key}: ERROR - {error}")
            price_lines.extend([f"- {provider_key}: ERROR - {error}", ""])
            continue

        priced = [
            record
            for record in records
            if any(record.get(field) is not None for field in MODEL_PRICE_FIELDS)
        ]
        total_models += len(records)
        total_prices += len(priced)
        model_lines.append(f"- {provider_key}: {len(records)} models")

        model_lines.extend(
            [
                "",
                f"## {provider_key} ({len(records)} models)",
                "",
                "| provider_key | model_id | display_name | model_type | input_modalities | output_modalities | context_window | max_output_tokens | supports_streaming | supports_tools | is_deprecated | indexed_at | created_at |",
                "|---|---|---|---|---|---|---|---|---|---|---|---|---|",
            ]
        )
        for record in sorted(records, key=lambda item: str(item.get("model_id", ""))):
            model_lines.append(
                f"| {provider_key} | {record.get('model_id', '-')} | {record.get('display_name') or '-'} | {record.get('model_type')} | {','.join(record.get('input_modalities') or ['text'])} | {','.join(record.get('output_modalities') or ['text'])} | {record.get('context_window') or '-'} | {record.get('max_output_tokens') or '-'} | {'yes' if record.get('supports_streaming') else 'no'} | {'yes' if record.get('supports_tools') else 'no'} | {'yes' if record.get('is_deprecated') else 'no'} | {now} | {now} |"
            )
        model_lines.append("")

        price_lines.extend(
            [
                f"## {provider_key} ({len(priced)} models)",
                "",
                "| provider_key | model_id | input_per_1m | output_per_1m | cached_input_per_1m | cache_write_per_1m | reasoning_per_1m | extra_fields | last_synced_price_at |",
                "|---|---|---|---|---|---|---|---|---|",
            ]
        )
        core = {
            "model_id",
            "input_per_1m",
            "output_per_1m",
            "cached_input_per_1m",
            "cache_write_per_1m",
            "reasoning_per_1m",
        }
        for row in sorted(priced, key=lambda item: str(item.get("model_id", ""))):
            extra = {
                key: value
                for key, value in row.items()
                if key not in core and key in MODEL_PRICE_FIELDS and value
            }
            price_lines.append(
                f"| {provider_key} | {row['model_id']} | {_money(row.get('input_per_1m'))} | {_money(row.get('output_per_1m'))} | {_money(row.get('cached_input_per_1m'))} | {_money(row.get('cache_write_per_1m'))} | {_money(row.get('reasoning_per_1m'))} | {json.dumps(extra, separators=(',', ':'))} | {now} |"
            )
        price_lines.append("")

    model_lines.extend(["", f"Total: {total_models} models", ""])
    price_lines.append(f"Total: {total_prices} model prices")

    (OUTPUT_DIR / "models.md").write_text("\n".join(model_lines))
    (OUTPUT_DIR / "prices.md").write_text("\n".join(price_lines))
    print(f"wrote {OUTPUT_DIR / 'models.md'}")
    print(f"wrote {OUTPUT_DIR / 'prices.md'}")


def _money(value: float | None) -> str:
    if value is None:
        return "-"
    return f"{value:.6f}"
