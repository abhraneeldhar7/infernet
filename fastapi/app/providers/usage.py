"""token usage normalization, the only token parser in the codebase

every provider we support answers in openai wire format, but the usage block
is not identical across them. the ai gateways add cache fields, deepseek names
the cache field differently, anthropic through its openai surface reports
cache reads and writes under their own names.

one function flattens all of it into five counters. nothing else in app/ may
read a provider usage block directly.
"""
from typing import Any


def _int(value: Any) -> int:
    try:
        return int(value or 0)
    except (TypeError, ValueError):
        return 0


def _details(usage: dict, name: str) -> dict:
    block = usage.get(name)
    return block if isinstance(block, dict) else {}


def normalize_usage(payload: dict[str, Any] | None) -> dict[str, int]:
    """token counters from one openai style response body

    missing fields are zero, never an exception. openai nests cache and
    reasoning under *_tokens_details, deepseek uses prompt_cache_hit_tokens,
    anthropic's openai surface reports cache reads and writes at the top level.
    """
    usage = (payload or {}).get("usage")
    if not isinstance(usage, dict):
        return {
            "input_tokens": 0,
            "output_tokens": 0,
            "cached_input_tokens": 0,
            "reasoning_tokens": 0,
            "cache_write_tokens": 0,
            "total_tokens": 0,
        }

    prompt_details = _details(usage, "prompt_tokens_details")
    completion_details = _details(usage, "completion_tokens_details")

    input_tokens = _int(usage.get("prompt_tokens") or usage.get("input_tokens"))
    output_tokens = _int(usage.get("completion_tokens") or usage.get("output_tokens"))

    cached_input = (
        _int(prompt_details.get("cached_tokens"))
        or _int(usage.get("prompt_cache_hit_tokens"))
        or _int(usage.get("cache_read_input_tokens"))
    )
    cache_write = (
        _int(prompt_details.get("cache_write_tokens"))
        or _int(usage.get("cache_creation_input_tokens"))
    )
    reasoning = (
        _int(completion_details.get("reasoning_tokens"))
        or _int(usage.get("reasoning_tokens"))
        or _int(usage.get("thoughts_token_count"))
    )

    # a provider may report total, but never trust it over the parts
    total = input_tokens + output_tokens or _int(usage.get("total_tokens"))

    return {
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "cached_input_tokens": cached_input,
        "reasoning_tokens": reasoning,
        "cache_write_tokens": cache_write,
        "total_tokens": total,
    }


def has_usage(payload: dict[str, Any] | None) -> bool:
    """whether the provider sent a usage block worth trusting"""
    return isinstance((payload or {}).get("usage"), dict)


def estimate_tokens(text: str) -> int:
    """rough count for a stream that sent no usage block.

    four characters per token is the usual english approximation. it exists
    only so an unmeasured request is not recorded as free.
    """
    return max(len(text) // 4, 1) if text else 0
