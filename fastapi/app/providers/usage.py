from typing import Any

_EMPTY_USAGE = {
    "input_tokens": 0,
    "output_tokens": 0,
    "cached_input_tokens": 0,
    "reasoning_tokens": 0,
    "cache_write_tokens": 0,
    "audio_input_tokens": 0,
    "audio_output_tokens": 0,
    "image_input_tokens": 0,
    "image_output_tokens": 0,
    "image_count": 0,
    "audio_seconds": 0,
    "video_seconds": 0,
    "request_count": 0,
    "total_tokens": 0,
}


def _int(value: Any) -> int:
    try:
        return int(value or 0)
    except (TypeError, ValueError):
        return 0


def _details(usage: dict, name: str) -> dict:
    block = usage.get(name)
    return block if isinstance(block, dict) else {}


def normalize_usage(payload: dict[str, Any] | None) -> dict[str, Any]:
    """token counters from one provider usage block.

    OpenAI-style, Anthropic OpenAI endpoint, Gemini OpenAI endpoint, OpenRouter
    and Vercel usage fields all map here. Missing counters stay zero.
    """
    usage = (payload or {}).get("usage")
    if not isinstance(usage, dict):
        return dict(_EMPTY_USAGE)

    prompt_details = _details(usage, "prompt_tokens_details")
    completion_details = _details(usage, "completion_tokens_details")
    input_details = _details(usage, "input_tokens_details")
    output_details = _details(usage, "output_tokens_details")
    input_audio = prompt_details.get("audio_tokens") or input_details.get("audio_tokens")
    output_audio = completion_details.get("audio_tokens") or output_details.get("audio_tokens")
    input_image = prompt_details.get("image_tokens") or input_details.get("image_tokens")
    output_image = completion_details.get("image_tokens") or output_details.get("image_tokens")

    input_tokens = _int(usage.get("prompt_tokens") or usage.get("input_tokens"))
    output_tokens = _int(usage.get("completion_tokens") or usage.get("output_tokens"))
    cached_input = (
        _int(prompt_details.get("cached_tokens"))
        or _int(input_details.get("cached_tokens"))
        or _int(usage.get("prompt_cache_hit_tokens"))
        or _int(usage.get("cache_read_input_tokens"))
    )
    cache_write = (
        _int(prompt_details.get("cache_write_tokens"))
        or _int(input_details.get("cache_write_tokens"))
        or _int(usage.get("cache_creation_input_tokens"))
    )
    reasoning = (
        _int(completion_details.get("reasoning_tokens"))
        or _int(output_details.get("reasoning_tokens"))
        or _int(usage.get("reasoning_tokens"))
        or _int(usage.get("thoughts_token_count"))
    )
    audio_input = _int(input_audio)
    audio_output = _int(output_audio)
    image_input = _int(input_image)
    image_output = _int(output_image)
    total = input_tokens + output_tokens or _int(usage.get("total_tokens"))

    return {
        **_EMPTY_USAGE,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "cached_input_tokens": cached_input,
        "reasoning_tokens": reasoning,
        "cache_write_tokens": cache_write,
        "audio_input_tokens": audio_input,
        "audio_output_tokens": audio_output,
        "image_input_tokens": image_input,
        "image_output_tokens": image_output,
        "total_tokens": total,
    }


def has_usage(payload: dict[str, Any] | None) -> bool:
    """whether the provider sent a usage block worth trusting"""
    return isinstance((payload or {}).get("usage"), dict)
