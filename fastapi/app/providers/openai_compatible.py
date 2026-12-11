"""the only adapter. every supported provider speaks openai wire format,
so a new provider is a registry entry, never a class."""
from collections.abc import AsyncIterator
from typing import Any

import httpx

from app.providers.base import ProviderError


class OpenAICompatibleAdapter:
    """base_url differs per provider, the protocol does not"""

    def __init__(self, base_url: str, timeout: float = 120.0) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout

    def _headers(self, api_key: str) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }

    async def list_models(self, api_key: str) -> list[dict[str, Any]]:
        """model records as the provider lists them, normalized to our shape.

        the openai shape is {"data": [{"id", "owned_by", ...}]}. google adds
        "supported_generation_methods" and "input_token_limit", which are worth
        keeping because they are the only free source of a context window.
        anything the provider does not send is left absent, never guessed.
        """
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(f"{self.base_url}/models", headers=self._headers(api_key))
        if response.status_code >= 300:
            raise ProviderError(response.status_code, _message(response))
        payload = response.json()
        return [_model_record(item) for item in payload.get("data", []) if item.get("id")]

    async def chat(self, api_key: str, body: dict[str, Any]) -> dict[str, Any]:
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            response = await client.post(
                f"{self.base_url}/chat/completions",
                headers=self._headers(api_key),
                json={**body, "stream": False},
            )
        if response.status_code >= 300:
            raise ProviderError(response.status_code, _message(response), _payload(response))
        return response.json()

    async def stream(self, api_key: str, body: dict[str, Any]) -> AsyncIterator[bytes]:
        """yields raw sse bytes. closes upstream when the client disconnects."""
        payload = {
            **body,
            "stream": True,
            "stream_options": {**(body.get("stream_options") or {}), "include_usage": True},
        }
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            async with client.stream(
                "POST",
                f"{self.base_url}/chat/completions",
                headers=self._headers(api_key),
                json=payload,
            ) as response:
                if response.status_code >= 300:
                    await response.aread()
                    raise ProviderError(response.status_code, _message(response), _payload(response))
                async for chunk in response.aiter_raw():
                    yield chunk


def _model_record(item: dict[str, Any]) -> dict[str, Any]:
    """one entry of a provider model list, reduced to the facts we store.

    absence stays absence: a provider that does not report a context window
    leaves it unset rather than claiming a default we cannot verify.
    """
    methods = item.get("supported_generation_methods")
    modalities = item.get("output_modalities")
    # openai style providers do not announce stream support, so it is assumed
    # unless the list explicitly reports generation methods that exclude it
    if isinstance(methods, list):
        streaming = "streamGenerateContent" in methods
    else:
        streaming = True
    return {
        "model_id": str(item["id"]),
        "display_name": item.get("name") or item.get("display_name") or None,
        "context_window": _number(item.get("input_token_limit") or item.get("context_window")),
        "max_output_tokens": _number(item.get("max_output_tokens") or item.get("output_token_limit")),
        "output_modalities": ",".join(modalities) if isinstance(modalities, list) else (modalities or "text"),
        "supports_streaming": bool(item.get("supports_streaming", streaming)),
        "supports_tools": bool(item.get("supports_tools", False)),
        "is_deprecated": bool(item.get("is_deprecated", False)),
    }


def _number(value: Any) -> int | None:
    try:
        return int(value) if value is not None else None
    except (TypeError, ValueError):
        return None


def _payload(response: httpx.Response) -> dict | None:
    try:
        data = response.json()
    except ValueError:
        return None
    return data if isinstance(data, dict) else None


def _message(response: httpx.Response) -> str:
    data = _payload(response)
    if data:
        error = data.get("error")
        if isinstance(error, dict) and error.get("message"):
            return str(error["message"])
        if isinstance(error, str):
            return error
    return f"provider returned {response.status_code}"
