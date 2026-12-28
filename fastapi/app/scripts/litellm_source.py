from typing import Any

import httpx

from app.providers.providers import model_type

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
    "opencode": "opencode",
}
_LABEL_PROVIDERS = {label: provider for provider, label in PROVIDER_LABELS.items()}


async def fetch(client: httpx.AsyncClient) -> dict[str, Any]:
    response = await client.get(LITELLM_URL)
    response.raise_for_status()
    return response.json()


def records(raw: dict[str, Any]) -> dict[str, dict[str, dict[str, Any]]]:
    """litellm entries grouped by provider key and model id."""
    result: dict[str, dict[str, dict[str, Any]]] = {}
    for key, entry in raw.items():
        if not isinstance(entry, dict):
            continue
        label = entry.get("litellm_provider")
        provider = _LABEL_PROVIDERS.get(label) if isinstance(label, str) else None
        if provider is None:
            continue
        prefix = f"{label}/"
        model_key = key[len(prefix):] if key.startswith(prefix) else key
        if not model_key:
            continue
        parsed = _record(entry)
        bucket = result.setdefault(provider, {})
        existing = bucket.get(model_key)
        if existing is None:
            bucket[model_key] = parsed
            continue
        for field, value in parsed.items():
            if existing.get(field) is None and value is not None:
                existing[field] = value
    return result


def _record(entry: dict[str, Any]) -> dict[str, Any]:
    mode = entry.get("mode")
    output_modalities = _output_modalities(mode)
    record: dict[str, Any] = {
        "model_type": model_type(mode, output_modalities),
        "context_window": _int(entry.get("max_input_tokens")),
        "max_output_tokens": _int(entry.get("max_output_tokens")),
        "supports_tools": bool(entry.get("supports_function_calling", False)),
        "input_modalities": _input_modalities(mode, bool(entry.get("supports_vision"))),
        "output_modalities": output_modalities,
    }
    record.update(_prices(entry))
    return record


def _output_modalities(mode: Any) -> list[str]:
    kind = model_type(mode)
    if kind in {"image", "audio", "video"}:
        return [kind]
    return ["text"]


def _input_modalities(mode: Any, vision: bool) -> list[str]:
    if mode == "audio_transcription":
        return ["audio"]
    if vision:
        return ["text", "image"]
    return ["text"]


def _prices(entry: dict[str, Any]) -> dict[str, float | None]:
    output_per_1m = _per_million(entry.get("output_cost_per_token"))
    reasoning_per_1m = _per_million(entry.get("output_cost_per_reasoning_token"))
    if reasoning_per_1m is None:
        reasoning_per_1m = output_per_1m
    return {
        "input_per_1m": _per_million(entry.get("input_cost_per_token")),
        "output_per_1m": output_per_1m,
        "cached_input_per_1m": _per_million(entry.get("cache_read_input_token_cost")),
        "cache_write_per_1m": _per_million(entry.get("cache_creation_input_token_cost")),
        "reasoning_per_1m": reasoning_per_1m,
        "audio_input_token_per_1m": _per_million(entry.get("input_cost_per_audio_token")),
        "audio_output_token_per_1m": _per_million(entry.get("output_cost_per_audio_token")),
        "image_input_token_per_1m": _per_million(entry.get("input_cost_per_image_token")),
        "image_output_token_per_1m": _per_million(entry.get("output_cost_per_image_token")),
        "image_per_unit": _float(entry.get("output_cost_per_image")),
        "audio_per_second": _float(entry.get("output_cost_per_second")),
        "video_per_second": _float(entry.get("output_cost_per_video_per_second")),
        "per_request": _float(entry.get("input_cost_per_request")),
    }


def _per_million(value: Any) -> float | None:
    number = _float(value)
    return round(number * 1_000_000, 8) if number is not None else None


def _float(value: Any) -> float | None:
    try:
        return float(value) if value is not None else None
    except (TypeError, ValueError):
        return None


def _int(value: Any) -> int | None:
    try:
        return int(value) if value is not None else None
    except (TypeError, ValueError):
        return None
