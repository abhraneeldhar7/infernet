from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class Provider:
    key: str
    label: str
    base_url: str
    home_url: str
    default_model: str | None = None
    # a public catalogue is scraped without a key, the rest need one in env
    models_url: str | None = None

    def headers(self, api_key: str) -> dict[str, str]:
        return {"Authorization": f"Bearer {api_key}"}

    def list_models(self, payload: dict) -> list[dict[str, Any]]:
        items = payload.get("data")
        if items is None:
            items = payload.get("models")
        return [
            normalise(item)
            for item in items or []
            if item.get("id") and not _negative_price(item)
        ]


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


def normalise(item: dict[str, Any]) -> dict[str, Any]:
    """one entry of a provider model list, reduced to the facts we store.

    absence stays absence: a provider that does not report a context window
    leaves it unset rather than claiming a default we cannot verify.
    """
    architecture = item.get("architecture") if isinstance(item.get("architecture"), dict) else {}
    modalities = item.get("modalities") if isinstance(item.get("modalities"), dict) else {}
    top = item.get("top_provider") if isinstance(item.get("top_provider"), dict) else {}
    topology = item.get("topology") if isinstance(item.get("topology"), dict) else {}
    features = item.get("parameters") or item.get("supported_parameters") or []
    output_mods = (
        item.get("output_modalities")
        or architecture.get("output_modalities")
        or modalities.get("output")
        or item.get("modalities")
    )
    input_mods = (
        item.get("input_modalities")
        or architecture.get("input_modalities")
        or modalities.get("input")
    )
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
        "supports_streaming": bool(item.get("supports_streaming", False)),
        "supports_tools": bool(item.get("supports_tools") or item.get("tools") or ("tools" in features)),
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
            key="opencode",
            label="OpenCode",
            base_url="https://opencode.ai/inference/openai/v1",
            home_url="https://opencode.ai/console",
            default_model="big-pickle",
            models_url="https://opencode.ai/inference/v1/models",
        ),
        Provider(
            key="nvidia",
            label="NVIDIA",
            base_url="https://integrate.api.nvidia.com/v1",
            home_url="https://build.nvidia.com/models",
            default_model="nvidia/nemotron-3.5-super-vl-120b-a12b",
        ),
        Provider(
            key="google",
            label="Google AI Studio",
            base_url="https://generativelanguage.googleapis.com/v1beta/openai",
            home_url="https://aistudio.google.com/welcome",
            default_model="gemini-flash-lite-latest",
        ),
        Provider(
            key="openrouter",
            label="OpenRouter",
            base_url="https://openrouter.ai/api/v1",
            home_url="https://openrouter.ai",
            default_model="openai/gpt-4o-mini",
            models_url="https://openrouter.ai/api/v1/models",
        ),
        Provider(
            key="anthropic",
            label="Anthropic",
            base_url="https://api.anthropic.com/v1",
            home_url="https://platform.claude.com/dashboard",
            default_model="claude-haiku-4-5",
        ),
        Provider(
            key="openai",
            label="OpenAI",
            base_url="https://api.openai.com/v1",
            home_url="https://platform.openai.com/home",
            default_model="gpt-4o-mini",
        ),
        Provider(
            key="vercel",
            label="Vercel AI Gateway",
            base_url="https://ai-gateway.vercel.sh/v1",
            home_url="https://vercel.com/ai-gateway",
            default_model="openai/gpt-4o-mini",
            models_url="https://ai-gateway.vercel.sh/v1/models",
        ),
        Provider(
            key="kimi",
            label="Kimi",
            base_url="https://api.moonshot.ai/v1",
            home_url="https://platform.kimi.ai/console",
            default_model="kimi-k2.6",
        ),
        Provider(
            key="deepseek",
            label="DeepSeek",
            base_url="https://api.deepseek.com/v1",
            home_url="https://platform.deepseek.com",
            default_model="deepseek-chat",
        ),
    )
}


def get_provider(key: str) -> Provider | None:
    return PROVIDERS.get(key)
