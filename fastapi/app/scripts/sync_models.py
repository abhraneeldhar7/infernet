import os
from dataclasses import dataclass
from pathlib import Path

import httpx
from dotenv import load_dotenv

from app.core.database import AsyncSessionLocal, dispose_engine
from app.providers.providers import PROVIDERS, Provider, normalise
from app.services.pricing_service import pricing_service
from utils.helpers import utcnow

TIMEOUT = 60.0
OUTPUT_DIR = Path(__file__).resolve().parent / "output"

# load project .env so provider catalogue keys are available to os.environ
load_dotenv(Path(__file__).resolve().parents[2] / ".env")


@dataclass(frozen=True)
class Result:
    provider_key: str
    models: int
    error: str | None = None


async def sync_models(local: bool = True) -> list[Result]:
    """one write per provider. running it again overwrites the same rows."""
    if local:
        return await _sync_models_local()

    results: list[Result] = []
    async with AsyncSessionLocal() as db, httpx.AsyncClient(timeout=TIMEOUT) as client:
        for provider in PROVIDERS.values():
            try:
                records = await _fetch(client, provider)
            except Exception as exc:  # noqa: BLE001, one provider down must not stop the rest
                await db.rollback()
                results.append(Result(provider.key, 0, str(exc)))
                continue

            written = await pricing_service.upsert_models(db, provider.key, records)
            await db.commit()
            results.append(Result(provider.key, written))

    await dispose_engine()
    return results


async def _sync_models_local() -> list[Result]:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    results: list[Result] = []
    provider_records: dict[str, list[dict] | None] = {}
    now = utcnow().isoformat()
    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        for provider in PROVIDERS.values():
            try:
                records = await _fetch(client, provider)
                records = [r for r in records if r.get("model_id")]
                results.append(Result(provider.key, len(records), None))
                provider_records[provider.key] = records
            except Exception as exc:  # noqa: BLE001, one provider down must not stop the rest
                results.append(Result(provider.key, 0, str(exc)))
                provider_records[provider.key] = None

    lines = ["# Models", ""]
    total = 0
    for r in results:
        if r.error:
            lines.append(f"- {r.provider_key}: ERROR - {r.error}")
        else:
            lines.append(f"- {r.provider_key}: {r.models} models")
            total += r.models
    lines.append("")
    lines.append(f"Total: {total} models")
    lines.append("")

    for r in results:
        records = provider_records.get(r.provider_key)
        if records is None:
            continue
        lines.append(f"## {r.provider_key} ({len(records)} models)")
        lines.append("")
        lines.append(
            "| provider_key | model_id | display_name | context_window | max_output_tokens | output_modalities | supports_streaming | supports_tools | is_deprecated | indexed_at | created_at |"
        )
        lines.append(
            "|---|---|---|---|---|---|---|---|---|---|---|"
        )
        for rec in sorted(records, key=lambda x: str(x.get("model_id", ""))):
            lines.append(
                f"| {r.provider_key} | {rec.get('model_id', '-')} | {rec.get('display_name') or '-'} | {rec.get('context_window') or '-'} | {rec.get('max_output_tokens') or '-'} | {rec.get('output_modalities') or '-'} | {'yes' if rec.get('supports_streaming') else 'no'} | {'yes' if rec.get('supports_tools') else 'no'} | {'yes' if rec.get('is_deprecated') else 'no'} | {now} | {now} |"
            )
        lines.append("")

    (OUTPUT_DIR / "models.md").write_text("\n".join(lines))
    print(f"wrote {OUTPUT_DIR / 'models.md'}")
    for r in results:
        if r.error:
            print(f"  {r.provider_key}: ERROR - {r.error}")
        else:
            print(f"  {r.provider_key}: {r.models} models")

    return results


async def _fetch(client: httpx.AsyncClient, provider: Provider) -> list[dict]:
    if provider.models_url:
        response = await client.get(provider.models_url)
        response.raise_for_status()
        return provider.list_models(response.json())

    key = os.environ.get(provider.key.upper() + "_API_KEY", "")
    if not key:
        raise RuntimeError(f"{provider.key.upper()}_API_KEY is not set")

    if provider.key == "google":
        response = await client.get(
            "https://generativelanguage.googleapis.com/v1beta/models",
            params={"key": key, "pageSize": 1000},
        )
        response.raise_for_status()
        return [normalise(_google(record)) for record in response.json().get("models", []) if record.get("name")]

    response = await client.get(f"{provider.base_url.rstrip('/')}/models", headers=provider.headers(key))
    response.raise_for_status()
    return provider.list_models(response.json())


def _google(record: dict) -> dict:
    """google lists "models/gemini-..." and does not use the openai id field"""
    methods = record.get("supportedGenerationMethods") or []
    return {
        "id": record["name"].removeprefix("models/"),
        "name": record.get("displayName"),
        "input_token_limit": record.get("inputTokenLimit"),
        "output_token_limit": record.get("outputTokenLimit"),
        "supported_generation_methods": methods,
        "supports_tools": "generateContent" in methods,
    }
