"""provider registry, one entry per openai compatible text to text endpoint

a provider is data, not code. anything that speaks /v1/chat/completions and
returns a usage block works by adding an entry here. models are discovered by
listing /v1/models on the connected account, so swapping providers or models
never touches the gateway.
"""
from dataclasses import dataclass

from app.providers.base import ProviderKind


@dataclass(frozen=True)
class ProviderInfo:
    key: str
    label: str
    kind: ProviderKind
    base_url: str
    docs: str
    note: str | None = None
    # the last resort when neither the request nor the card names a model.
    # it is only used if the connected account actually lists it, so a stale
    # default fails loudly at the gateway instead of reaching the provider.
    default_model: str | None = None


REGISTRY: dict[str, ProviderInfo] = {
    "openai": ProviderInfo(
        key="openai",
        label="OpenAI",
        kind=ProviderKind.OPENAI_COMPATIBLE,
        base_url="https://api.openai.com/v1",
        docs="https://platform.openai.com/docs/api-reference",
        default_model="gpt-4o-mini",
    ),
    "anthropic": ProviderInfo(
        key="anthropic",
        label="Anthropic",
        kind=ProviderKind.OPENAI_COMPATIBLE,
        base_url="https://api.anthropic.com/v1",
        docs="https://docs.anthropic.com/en/api/openai-sdk",
        note="uses anthropic's openai compatible surface",
        default_model="claude-haiku-4-5",
    ),
    "google": ProviderInfo(
        key="google",
        label="Google Gemini",
        kind=ProviderKind.OPENAI_COMPATIBLE,
        base_url="https://generativelanguage.googleapis.com/v1beta/openai",
        docs="https://ai.google.dev/gemini-api/docs/openai",
        note="openai compatible surface, models are listed without the openai suffix",
        default_model="gemini-2.5-flash",
    ),
    "deepseek": ProviderInfo(
        key="deepseek",
        label="DeepSeek",
        kind=ProviderKind.OPENAI_COMPATIBLE,
        base_url="https://api.deepseek.com/v1",
        docs="https://api-docs.deepseek.com",
        default_model="deepseek-chat",
    ),
    "openrouter": ProviderInfo(
        key="openrouter",
        label="OpenRouter",
        kind=ProviderKind.OPENAI_COMPATIBLE,
        base_url="https://openrouter.ai/api/v1",
        docs="https://openrouter.ai/docs",
        default_model="openai/gpt-4o-mini",
    ),
    "kimi": ProviderInfo(
        key="kimi",
        label="Kimi (Moonshot)",
        kind=ProviderKind.OPENAI_COMPATIBLE,
        base_url="https://api.moonshot.ai/v1",
        docs="https://platform.moonshot.ai/docs",
        default_model="kimi-k2.6",
    ),
    "qwen": ProviderInfo(
        key="qwen",
        label="Qwen (DashScope)",
        kind=ProviderKind.OPENAI_COMPATIBLE,
        base_url="https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
        docs="https://www.alibabacloud.com/help/en/model-studio/compatibility-of-openai-with-dashscope",
        note="international endpoint, change to dashscope.aliyuncs.com for china",
        default_model="qwen3.7-plus",
    ),
    "vercel": ProviderInfo(
        key="vercel",
        label="Vercel AI Gateway",
        kind=ProviderKind.OPENAI_COMPATIBLE,
        base_url="https://ai-gateway.vercel.sh/v1",
        docs="https://vercel.com/docs/ai-gateway/openai-compat",
        default_model="openai/gpt-4o-mini",
    ),
}


class UnknownProvider(Exception):
    """provider_key is not in the registry"""


class NoModelResolved(Exception):
    """the request, the card and the registry all failed to name a model"""


def get_provider(provider_key: str) -> ProviderInfo:
    try:
        return REGISTRY[provider_key]
    except KeyError:
        raise UnknownProvider(provider_key) from None


def resolve_model(
    provider_key: str,
    requested: str | None,
    card_model: str | None,
    available: list[str],
) -> str:
    """pick the model for one request.

    the order is request, then card, then the provider default, which is what
    makes an openai compatible client work without being told anything. the
    registry default is only accepted when the connected account actually
    lists it, so a stale default becomes a clear error here rather than a
    provider failure upstream.
    """
    if requested and requested != "auto":
        return requested
    if card_model:
        return card_model

    fallback = get_provider(provider_key).default_model
    if fallback and fallback in set(available):
        return fallback

    raise NoModelResolved(
        f"this card does not pin a model and the provider default is not available, "
        f"send one of the {len(available)} models this account lists"
    )