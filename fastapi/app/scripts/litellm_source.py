from typing import Any

import httpx

LITELLM_URL = "https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json"

PROVIDER_LABELS = {
    "openai": "openai",
    "anthropic": "anthropic",
    "google": "gemini",
    "deepseek": "deepseek",
    "kimi": "moonshot",
    "openrouter": "openrouter",
    "vercel": "vercel_ai_gateway",
    "nvidia": "nvidia_nim",
}
_LABEL_PROVIDERS = {label: provider for provider, label in PROVIDER_LABELS.items()}

async def fetch_litellm(client: httpx.AsyncClient) -> dict[str, Any]:
    response = await client.get(LITELLM_URL)
    response.raise_for_status()
    return response.json()


def _model_id(key: str, label: str) -> str:
    prefix = f"{label}/"
    return key[len(prefix):] if key.startswith(prefix) else key


def limit_lookup(raw: dict[str, Any]) -> dict[tuple[str, str], tuple[int | None, int | None]]:
    result: dict[tuple[str, str], tuple[int | None, int | None]] = {}
    for key, entry in raw.items():
        if not isinstance(entry, dict):
            continue
        label = entry.get("litellm_provider")
        provider = _LABEL_PROVIDERS.get(label)
        if provider is None:
            continue
        model_id = _model_id(key, label)
        if not model_id:
            continue
        context = _int(entry.get("max_input_tokens"))
        output = _int(entry.get("max_output_tokens"))
        current = result.get((provider, model_id))
        if current is None:
            result[(provider, model_id)] = (context, output)
        else:
            result[(provider, model_id)] = (current[0] or context, current[1] or output)
    return result


def price_rows(raw: dict[str, Any], provider_key: str, catalog_ids: set[str]) -> list[dict]:
    label = PROVIDER_LABELS.get(provider_key)
    if label is None:
        return []
    rows: dict[str, dict] = {}
    for key, entry in raw.items():
        if not isinstance(entry, dict) or entry.get("litellm_provider") != label:
            continue
        model_id = _model_id(key, label)
        if not model_id or model_id not in catalog_ids:
            continue
        row = _price_row(model_id, entry)
        if row is not None:
            rows.setdefault(model_id, row)
    return list(rows.values())


def _price_row(model_id: str, entry: dict[str, Any]) -> dict | None:
    input_per_1m = _per_million(entry.get("input_cost_per_token"))
    output_per_1m = _per_million(entry.get("output_cost_per_token"))
    cached_input_per_1m = _per_million(entry.get("cache_read_input_token_cost"))
    cache_write_per_1m = _per_million(entry.get("cache_creation_input_token_cost"))
    reasoning_per_1m = _per_million(entry.get("output_cost_per_reasoning_token"))
    if reasoning_per_1m is None:
        reasoning_per_1m = output_per_1m
    if None in (input_per_1m, output_per_1m, cached_input_per_1m, cache_write_per_1m, reasoning_per_1m):
        return None
    row = {
        "model_id": model_id,
        "input_per_1m": input_per_1m,
        "output_per_1m": output_per_1m,
        "cached_input_per_1m": cached_input_per_1m,
        "cache_write_per_1m": cache_write_per_1m,
        "reasoning_per_1m": reasoning_per_1m,
        "audio_input_token_per_1m": _per_million(entry.get("input_cost_per_audio_token")),
        "audio_output_token_per_1m": _per_million(entry.get("output_cost_per_audio_token")),
        "image_input_token_per_1m": _per_million(entry.get("input_cost_per_image_token")),
        "image_output_token_per_1m": _per_million(entry.get("output_cost_per_image_token")),
        "image_per_unit": _number(entry.get("output_cost_per_image")),
        "audio_per_second": _number(entry.get("output_cost_per_second")),
        "video_per_second": _number(entry.get("output_cost_per_video_per_second")),
        "per_request": _number(entry.get("input_cost_per_request")),
    }
    return row


def _per_million(value: Any) -> float | None:
    number = _number(value)
    return round(number * 1_000_000, 8) if number is not None else None


def _number(value: Any) -> float | None:
    try:
        return float(value) if value is not None else None
    except (TypeError, ValueError):
        return None


def _int(value: Any) -> int | None:
    try:
        return int(value) if value is not None else None
    except (TypeError, ValueError):
        return None
