import os
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class Provider:
    key: str
    label: str
    base_url: str
    home_url: str
    models_url: str
    default_model: str | None = None
    # env variable for the catalogue key, None means the endpoint is public
    api_key_env: str | None = None
    # bearer header, query parameter or anthropic auth header
    auth: str = "bearer"
    models_params: tuple[tuple[str, str], ...] = ()

    def models_request(self) -> tuple[dict[str, str], dict[str, str]]:
        headers: dict[str, str] = {}
        params = dict(self.models_params)
        if self.api_key_env:
            key = os.environ.get(self.api_key_env)
            if not key:
                raise RuntimeError(f"{self.api_key_env} is not set")
            if self.auth == "query":
                params["key"] = key
            elif self.auth == "anthropic":
                headers["Authorization"] = f"Bearer {key}"
                headers["anthropic-version"] = "2023-06-01"
            else:
                headers["Authorization"] = f"Bearer {key}"
        return headers, params


_MODEL_TYPES = {
    "language": "chat",
    "chat": "chat",
    "text": "chat",
    "completion": "chat",
    "responses": "chat",
    "decision": "chat",
    "embedding": "embedding",
    "image": "image",
    "image_generation": "image",
    "image_edit": "image",
    "audio": "audio",
    "audio_transcription": "audio",
    "audio_speech": "audio",
    "transcription": "audio",
    "speech": "audio",
    "realtime": "audio",
    "video": "video",
    "video_generation": "video",
}


def model_type(value: Any, output_modalities: list[str] | None = None) -> str:
    explicit = str(value or "").lower()
    if explicit:
        return _MODEL_TYPES.get(explicit, "chat")
    output = {str(item).lower() for item in output_modalities or []}
    for kind in ("video", "image", "audio", "embedding"):
        if kind in output:
            return kind
    return "chat"


def normalise(provider_key: str, item: dict[str, Any]) -> dict[str, Any] | None:
    """one entry of a provider model list, reduced to the facts we store."""
    if _negative_price(item):
        return None
    raw_id = item.get("id") or item.get("name")
    if not raw_id:
        return None
    model_id = str(raw_id).removeprefix("models/")
    if not model_id:
        return None

    limit = _mapping(item.get("limit"))
    capabilities = _mapping(item.get("capabilities"))
    tools = _mapping(capabilities.get("tools"))
    features = item.get("parameters") or item.get("supported_parameters") or []
    output_modalities = _modalities(item, "output")
    input_modalities = _modalities(item, "input")
    explicit_type = item.get("type") or item.get("mode")
    record: dict[str, Any] = {
        "model_key": model_id,
        "display_name": _display_name(item, model_id, raw_id),
        "model_type": model_type(explicit_type, output_modalities) if explicit_type or output_modalities else None,
        "context_window": _int(
            item.get("context_window")
            or item.get("context_length")
            or item.get("context")
            or item.get("input_token_limit")
            or item.get("inputTokenLimit")
            or limit.get("context")
        ),
        "max_output_tokens": _int(
            item.get("max_output_tokens")
            or item.get("max_tokens")
            or item.get("output_token_limit")
            or item.get("outputTokenLimit")
            or limit.get("output")
            or _mapping(item.get("top_provider")).get("max_completion_tokens")
            or _mapping(item.get("topology")).get("max_completion_tokens")
        ),
        "output_modalities": output_modalities,
        "input_modalities": input_modalities,
        "supports_streaming": bool(item.get("supports_streaming", False)),
        "supports_tools": bool(
            item.get("supports_tools")
            or item.get("tools")
            or tools.get("supported")
            or ("tools" in features)
        ),
        "is_deprecated": bool(item.get("is_deprecated", False)),
    }
    if not record["supports_streaming"] and record["model_type"] == "chat":
        record["supports_streaming"] = True
    record.update(_provider_prices(provider_key, item))
    return record


def _display_name(item: dict[str, Any], model_id: str, raw_id: Any) -> str:
    name = item.get("display_name") or item.get("displayName")
    if not name:
        candidate = item.get("name")
        if candidate and str(candidate) != str(raw_id):
            name = candidate
    if name:
        return str(name)
    base = model_id.rsplit("/", 1)[-1]
    return base.replace("_", " ").replace("-", " ").title()


def _modalities(item: dict[str, Any], direction: str) -> list[str] | None:
    architecture = _mapping(item.get("architecture"))
    modalities = _mapping(item.get("modalities"))
    if direction == "output":
        value = (
            item.get("output_modalities")
            or item.get("outputModalities")
            or architecture.get("output_modalities")
            or modalities.get("output")
        )
    else:
        value = (
            item.get("input_modalities")
            or item.get("inputModalities")
            or architecture.get("input_modalities")
            or modalities.get("input")
        )
    if isinstance(value, list):
        kinds: list[str] = []
        for entry in value:
            kind = _modality_kind(str(entry).lower())
            if kind not in kinds:
                kinds.append(kind)
        return kinds or None
    if isinstance(value, str) and value:
        return [_modality_kind(value.lower())]
    return None


def _modality_kind(value: str) -> str:
    if value == "application/pdf":
        return "pdf"
    if value in {"text", "image", "audio", "video", "pdf", "file"}:
        return value
    if value in {"embedding", "decision"}:
        return "text"
    if value.startswith(("image/", "audio/", "video/")):
        return value.split("/", 1)[0]
    return "file"


def _negative_price(item: dict[str, Any]) -> bool:
    """a negative value in a price map is a sentinel that means "price varies", not a price"""
    pricing = item.get("pricing")
    if not isinstance(pricing, dict):
        return False
    for value in pricing.values():
        try:
            if value is not None and float(value) < 0:
                return True
        except (TypeError, ValueError):
            continue
    return False


def _provider_prices(provider_key: str, item: dict[str, Any]) -> dict[str, float | None]:
    pricing = _mapping(item.get("pricing"))
    cost = _mapping(item.get("cost"))
    if provider_key == "openrouter" and pricing:
        return _openrouter_prices(pricing)
    if provider_key == "vercel" and pricing:
        return _vercel_prices(pricing)
    if provider_key == "opencode" and cost:
        return _opencode_prices(cost)
    return {}


def _openrouter_prices(pricing: dict[str, Any]) -> dict[str, float | None]:
    output_per_1m = _per_million(pricing.get("completion"))
    reasoning_per_1m = _per_million(pricing.get("internal_reasoning"))
    if reasoning_per_1m is None:
        reasoning_per_1m = output_per_1m
    return {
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
        "per_request": _float(pricing.get("request")),
    }


def _vercel_prices(pricing: dict[str, Any]) -> dict[str, float | None]:
    output_per_1m = _per_million(pricing.get("output"))
    reasoning_per_1m = _per_million(pricing.get("reasoning"))
    if reasoning_per_1m is None:
        reasoning_per_1m = output_per_1m
    image_per_unit = _float(pricing.get("image"))
    if image_per_unit is None:
        image_per_unit = _list_cost(pricing.get("image_dimension_quality_pricing"), "cost")
    return {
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
        "audio_per_second": _float(pricing.get("speech_output_cost_per_second")),
        "video_per_second": _list_cost(pricing.get("video_duration_pricing"), "cost_per_second"),
        "per_request": _float(pricing.get("request")),
    }


def _opencode_prices(cost: dict[str, Any]) -> dict[str, float | None]:
    text = _mapping(cost.get("text"))
    text_input = _mapping(text.get("input"))
    text_output = _mapping(text.get("output"))
    cache = _mapping(text_input.get("cache"))
    audio_input = _mapping(_mapping(cost.get("audio")).get("input"))
    audio_output = _mapping(_mapping(cost.get("audio")).get("output"))
    image_input = _mapping(_mapping(cost.get("image")).get("input"))
    image_output = _mapping(_mapping(cost.get("image")).get("output"))
    video_output = _mapping(_mapping(cost.get("video")).get("output"))

    output_per_1m = _token_rate(text_output)
    return {
        "input_per_1m": _token_rate(text_input),
        "output_per_1m": output_per_1m,
        "cached_input_per_1m": _float(cache.get("read")),
        "cache_write_per_1m": _cache_write(cache.get("write")),
        "reasoning_per_1m": output_per_1m,
        "audio_input_token_per_1m": _token_rate(audio_input),
        "audio_output_token_per_1m": _token_rate(audio_output),
        "image_input_token_per_1m": _token_rate(image_input),
        "image_output_token_per_1m": _token_rate(image_output),
        "image_per_unit": _float(image_output.get("price")) if image_output.get("unit") == "image" else None,
        "audio_per_second": _audio_per_second(audio_input),
        "video_per_second": _float(video_output.get("price")) if video_output.get("unit") == "second" else None,
        "per_request": None,
    }


def _list_cost(entries: object, key: str) -> float | None:
    """first entry of a tiered price list, e.g. lowest resolution or default size"""
    if not isinstance(entries, list):
        return None
    for entry in entries:
        if isinstance(entry, dict):
            value = _float(entry.get(key))
            if value is not None:
                return value
    return None


def _token_rate(node: dict[str, Any]) -> float | None:
    """opencode states text and audio token prices per million, a unit means a different scale"""
    if node.get("unit"):
        return None
    return _float(node.get("price"))


def _cache_write(value: Any) -> float | None:
    """cache writes are tiered by ttl, the shortest window is the base rate"""
    if isinstance(value, dict):
        for key in ("30m", "12h"):
            rate = _float(value.get(key))
            if rate is not None:
                return rate
        return None
    return _float(value)


def _audio_per_second(node: dict[str, Any]) -> float | None:
    """audio billed per minute converts to the per second column"""
    if node.get("unit") != "minute":
        return None
    price = _float(node.get("price"))
    return round(price / 60, 8) if price is not None else None


def _per_million(value: Any) -> float | None:
    number = _float(value)
    return round(number * 1_000_000, 8) if number is not None else None


def _mapping(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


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


PROVIDERS: dict[str, Provider] = {
    "opencode": Provider(
        key="opencode",
        label="OpenCode",
        base_url="https://opencode.ai/inference/openai/v1",
        home_url="https://opencode.ai/console",
        models_url="https://opencode.ai/inference/v1/models",
        default_model="big-pickle",
    ),
    "nvidia": Provider(
        key="nvidia",
        label="NVIDIA",
        base_url="https://integrate.api.nvidia.com/v1",
        home_url="https://build.nvidia.com/models",
        models_url="https://integrate.api.nvidia.com/v1/models",
        default_model="nvidia/nemotron-3.5-super-vl-120b-a12b",
        api_key_env="NVIDIA_API_KEY",
    ),
    "google": Provider(
        key="google",
        label="Google AI Studio",
        base_url="https://generativelanguage.googleapis.com/v1beta/openai",
        home_url="https://aistudio.google.com/welcome",
        models_url="https://generativelanguage.googleapis.com/v1beta/models",
        default_model="gemini-flash-lite-latest",
        api_key_env="GOOGLE_API_KEY",
        auth="query",
        models_params=(("pageSize", "1000"),),
    ),
    "openrouter": Provider(
        key="openrouter",
        label="OpenRouter",
        base_url="https://openrouter.ai/api/v1",
        home_url="https://openrouter.ai",
        models_url="https://openrouter.ai/api/v1/models",
        default_model="openrouter/free",
    ),
    "anthropic": Provider(
        key="anthropic",
        label="Anthropic",
        base_url="https://api.anthropic.com/v1",
        home_url="https://platform.claude.com/dashboard",
        models_url="https://api.anthropic.com/v1/models",
        default_model="claude-haiku-4-5",
        api_key_env="ANTHROPIC_API_KEY",
        auth="anthropic",
    ),
    "openai": Provider(
        key="openai",
        label="OpenAI",
        base_url="https://api.openai.com/v1",
        home_url="https://platform.openai.com/home",
        models_url="https://api.openai.com/v1/models",
        default_model="gpt-4o-mini",
        api_key_env="OPENAI_API_KEY",
    ),
    "vercel": Provider(
        key="vercel",
        label="Vercel AI Gateway",
        base_url="https://ai-gateway.vercel.sh/v1",
        home_url="https://vercel.com/ai-gateway",
        models_url="https://ai-gateway.vercel.sh/v1/models",
        default_model="openai/gpt-4o-mini",
    ),
    "kimi": Provider(
        key="kimi",
        label="Kimi",
        base_url="https://api.moonshot.ai/v1",
        home_url="https://platform.kimi.ai/console",
        models_url="https://api.moonshot.ai/v1/models",
        default_model="kimi-k2.6",
        api_key_env="KIMI_API_KEY",
    ),
    "deepseek": Provider(
        key="deepseek",
        label="DeepSeek",
        base_url="https://api.deepseek.com/v1",
        home_url="https://platform.deepseek.com",
        models_url="https://api.deepseek.com/v1/models",
        default_model="deepseek-chat",
        api_key_env="DEEPSEEK_API_KEY",
    ),
}


def get_provider(key: str) -> Provider | None:
    return PROVIDERS.get(key)
