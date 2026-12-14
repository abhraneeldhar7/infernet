import os
from contextlib import AsyncExitStack
from dataclasses import dataclass
from pathlib import Path

import httpx
from dotenv import load_dotenv
from sqlalchemy import update

from app.core.database import AsyncSessionLocal, dispose_engine
from app.core.schema import Model
from app.providers.providers import PROVIDERS, Provider, normalise
from app.scripts.litellm_source import fetch_litellm, limit_lookup
from app.services.model_service import model_service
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
    results: list[Result] = []
    provider_records: dict[str, list[dict] | None] = {}

    async with AsyncExitStack() as stack:
        client = await stack.enter_async_context(httpx.AsyncClient(timeout=TIMEOUT))
        db = None if local else await stack.enter_async_context(AsyncSessionLocal())
        limits = await _load_limits(client)

        for provider in PROVIDERS.values():
            try:
                records = await _records(client, provider)
                _fill_limits(records, provider.key, limits)
                if db is None:
                    provider_records[provider.key] = records
                    results.append(Result(provider.key, len(records)))
                else:
                    written = await model_service.upsert_models(db, provider.key, records)
                    await _deprecate_missing(db, provider.key, records)
                    await db.commit()
                    results.append(Result(provider.key, written))
            except Exception as exc:  # noqa: BLE001, one provider down must not stop the rest
                if db is not None:
                    await db.rollback()
                provider_records[provider.key] = None
                results.append(Result(provider.key, 0, str(exc)))

    if local:
        _write_report(results, provider_records)
    else:
        await dispose_engine()
    return results


async def _deprecate_missing(db, provider_key: str, records: list[dict]) -> None:
    returned = {record["model_id"] for record in records}
    existing = await model_service.list_for_provider(db, provider_key)
    missing = [model.model_id for model in existing if model.model_id not in returned]
    if missing:
        await db.execute(
            update(Model)
            .where(Model.provider_key == provider_key, Model.model_id.in_(missing))
            .values(is_deprecated=True)
        )


async def _load_limits(client: httpx.AsyncClient) -> dict[tuple[str, str], tuple[int | None, int | None]]:
    try:
        return limit_lookup(await fetch_litellm(client))
    except Exception:  # noqa: BLE001, litellm limits are optional enrichment
        return {}


def _fill_limits(
    records: list[dict],
    provider_key: str,
    limits: dict[tuple[str, str], tuple[int | None, int | None]],
) -> None:
    for record in records:
        context, output = limits.get((provider_key, record["model_id"]), (None, None))
        if not record.get("context_window") and context:
            record["context_window"] = context
        if not record.get("max_output_tokens") and output:
            record["max_output_tokens"] = output


async def _records(client: httpx.AsyncClient, provider: Provider) -> list[dict]:
    records = [record for record in await _fetch(client, provider) if record.get("model_id")]
    if not records:
        raise RuntimeError("no models returned")
    for record in records:
        record["model_type"] = _model_type(record)
    return records


def _model_type(record: dict) -> str:
    output = {str(value).lower() for value in record.get("output_modalities") or []}
    for kind in ("video", "image", "audio"):
        if kind in output:
            return kind
    text = f"{record.get('model_id', '')} {record.get('display_name') or ''}".lower()
    if "embedding" in text:
        return "embedding"
    if any(word in text for word in ("tts", "whisper", "transcribe", "audio", "speech", "lyria")):
        return "audio"
    if any(word in text for word in ("image", "dall-e", "nano-banana")):
        return "image"
    if any(word in text for word in ("video", "veo", "sora")):
        return "video"
    return "chat"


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

    if provider.key == "anthropic":
        response = await client.get(
            "https://api.anthropic.com/v1/models",
            headers={"Authorization": f"Bearer {key}", "anthropic-version": "2023-06-01"},
        )
        response.raise_for_status()
        return [normalise(record) for record in response.json().get("data", []) if record.get("id")]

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


def _write_report(results: list[Result], provider_records: dict[str, list[dict] | None]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    now = utcnow().isoformat()
    lines = ["# Models", ""]
    total = 0
    for result in results:
        if result.error:
            lines.append(f"- {result.provider_key}: ERROR - {result.error}")
        else:
            lines.append(f"- {result.provider_key}: {result.models} models")
            total += result.models
    lines.extend(["", f"Total: {total} models", ""])

    for result in results:
        records = provider_records.get(result.provider_key)
        if records is None:
            continue
        lines.append(f"## {result.provider_key} ({len(records)} models)")
        lines.append("")
        lines.append(
            "| provider_key | model_id | display_name | model_type | input_modalities | output_modalities | context_window | max_output_tokens | supports_streaming | supports_tools | is_deprecated | indexed_at | created_at |"
        )
        lines.append("|---|---|---|---|---|---|---|---|---|---|---|---|---|")
        for record in sorted(records, key=lambda item: str(item.get("model_id", ""))):
            lines.append(
                f"| {result.provider_key} | {record.get('model_id', '-')} | {record.get('display_name') or '-'} | {record.get('model_type')} | {','.join(record.get('input_modalities') or ['text'])} | {','.join(record.get('output_modalities') or ['text'])} | {record.get('context_window') or '-'} | {record.get('max_output_tokens') or '-'} | {'yes' if record.get('supports_streaming') else 'no'} | {'yes' if record.get('supports_tools') else 'no'} | {'yes' if record.get('is_deprecated') else 'no'} | {now} | {now} |"
            )
        lines.append("")

    (OUTPUT_DIR / "models.md").write_text("\n".join(lines))
    print(f"wrote {OUTPUT_DIR / 'models.md'}")
