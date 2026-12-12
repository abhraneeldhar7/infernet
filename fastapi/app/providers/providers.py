from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class Provider:
    key: str
    label: str
    base_url: str
    docs: str
    note: str | None = None
    default_model: str | None = None
    # bare model ids map to this key when a price entry carries no vendor
    price_prefixes: tuple[str, ...] = ()
    # a public catalogue is scraped without a key, the rest need one in env
    models_url: str | None = None

    def headers(self, api_key: str) -> dict[str, str]:
        return {"Authorization": f"Bearer {api_key}"}

    def list_models(self, payload: dict) -> list[dict[str, Any]]:
        items = payload.get("data")
        if items is None:
            items = payload.get("models")
        return [normalise(item) for item in items or [] if item.get("id")]


def normalise(item: dict[str, Any]) -> dict[str, Any]:
    """one entry of a provider model list, reduced to the facts we store.

    absence stays absence: a provider that does not report a context window
    leaves it unset rather than claiming a default we cannot verify.
    """
    methods = item.get("supported_generation_methods")
    architecture = item.get("architecture") if isinstance(item.get("architecture"), dict) else {}
    top = item.get("top_provider") if isinstance(item.get("top_provider"), dict) else {}
    topology = item.get("topology") if isinstance(item.get("topology"), dict) else {}
    features = item.get("parameters") or item.get("supported_parameters") or []
    output_mods = item.get("output_modalities") or architecture.get("output_modalities") or item.get("modalities")
    input_mods = item.get("input_modalities") or architecture.get("input_modalities") or ["text"]
    streaming = "streamGenerateContent" in methods if isinstance(methods, list) else True
    tools = item.get("supports_tools") or item.get("tools") or ("tools" in features)
    return {
        "model_id": str(item["id"]),
        "display_name": _display_name(item),
        "context_window": _number(
            item.get("context_window")
            or item.get("context_length")
            or item.get("context")
            or item.get("input_token_limit")
            or top.get("context_length")
        ),
        "max_output_tokens": _number(
            item.get("max_output_tokens")
            or item.get("max_tokens")
            or item.get("output_token_limit")
            or top.get("max_completion_tokens")
            or topology.get("max_completion_tokens")
        ),
        "output_modalities": _modalities_list(output_mods, architecture),
        "input_modalities": _modalities_list(input_mods, architecture),
        "supports_streaming": bool(item.get("supports_streaming", streaming)),
        "supports_tools": bool(tools),
        "is_deprecated": bool(item.get("is_deprecated", False)),
    }


def _display_name(item: dict[str, Any]) -> str:
    """build a readable display name from the model id if the provider didn't send one"""
    name = item.get("name") or item.get("display_name")
    if name:
        return str(name)
    model_id = str(item.get("id", ""))
    base = model_id.rsplit("/", 1)[-1]
    return base.replace("_", " ").replace("-", " ").title()


def _number(value: Any) -> int | None:
    try:
        return int(value) if value is not None else None
    except (TypeError, ValueError):
        return None


def _modalities_list(value: Any, architecture: dict) -> list[str]:
    if isinstance(value, dict):
        value = value.get("output")
    if isinstance(value, list):
        return [str(item) for item in value] or ["text"]
    arch_mods = architecture.get("output_modalities") or architecture.get("input_modalities")
    if isinstance(arch_mods, list):
        return [str(item) for item in arch_mods]
    if isinstance(arch_mods, str):
        return [arch_mods]
    if isinstance(value, str):
        return [value]
    return ["text"]


PROVIDERS: dict[str, Provider] = {
    provider.key: provider
    for provider in (
        Provider(
            key="openai",
            label="OpenAI",
            base_url="https://api.openai.com/v1",
            docs="https://platform.openai.com/docs/api-reference",
            default_model="gpt-4o-mini",
            price_prefixes=("gpt-", "o1", "o3", "o4", "text-embedding", "davinci"),
        ),
        Provider(
            key="anthropic",
            label="Anthropic",
            base_url="https://api.anthropic.com/v1",
            docs="https://docs.anthropic.com/en/api/openai-sdk",
            note="uses anthropic's openai compatible surface",
            default_model="claude-haiku-4-5",
            price_prefixes=("claude",),
        ),
        Provider(
            key="google",
            label="Google Gemini",
            base_url="https://generativelanguage.googleapis.com/v1beta/openai",
            docs="https://ai.google.dev/gemini-api/docs/openai",
            note="openai compatible surface, models are listed without the openai suffix",
            default_model="gemini-2.5-flash",
            price_prefixes=("gemini",),
        ),
        Provider(
            key="deepseek",
            label="DeepSeek",
            base_url="https://api.deepseek.com/v1",
            docs="https://api-docs.deepseek.com",
            default_model="deepseek-chat",
            price_prefixes=("deepseek",),
        ),
        Provider(
            key="openrouter",
            label="OpenRouter",
            base_url="https://openrouter.ai/api/v1",
            docs="https://openrouter.ai/docs",
            default_model="openai/gpt-4o-mini",
            models_url="https://openrouter.ai/api/v1/models",
        ),
        Provider(
            key="kimi",
            label="Kimi (Moonshot)",
            base_url="https://api.moonshot.ai/v1",
            docs="https://platform.moonshot.ai/docs",
            default_model="kimi-k2.6",
            price_prefixes=("kimi",),
        ),
        Provider(
            key="vercel",
            label="Vercel AI Gateway",
            base_url="https://ai-gateway.vercel.sh/v1",
            docs="https://vercel.com/docs/ai-gateway/openai-compat",
            default_model="openai/gpt-4o-mini",
            models_url="https://ai-gateway.vercel.sh/v1/models",
        ),
        Provider(
            key="nvidia",
            label="NVIDIA",
            base_url="https://integrate.api.nvidia.com/v1",
            docs="https://docs.nvidia.com/nim/large-language-models/reference/api-reference",
            note="NVIDIA NIM inference microservices (OpenAI-compatible)",
            default_model="nemotron-3-super-120b-a12b",
            price_prefixes=("nemotron", "nvidia"),
        ),
    )
}


def get_provider(key: str) -> Provider | None:
    return PROVIDERS.get(key)


def resolve_model(provider_key: str, requested: str | None, card_model: str | None, models: list[str]) -> str | None:
    """pick the model for one request: request, then card, then the provider default.

    the default is only accepted when our catalogue lists it, so a stale entry
    becomes a clear error here rather than a provider failure upstream.
    """
    if requested and requested != "auto":
        return requested
    if card_model:
        return card_model
    provider = PROVIDERS.get(provider_key)
    if provider and provider.default_model and provider.default_model in models:
        return provider.default_model
    return None


# litellm stores openai and anthropic entries bare, so the model id says which
# family it belongs to. this is the mapping from a bare id to our provider key.
def provider_for_model(model_id: str) -> str | None:
    lowered = model_id.lower()
    for provider in PROVIDERS.values():
        if lowered.startswith(provider.price_prefixes):
            return provider.key
    return None
