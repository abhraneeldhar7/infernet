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

    async def list_models(self, api_key: str) -> list[str]:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(f"{self.base_url}/models", headers=self._headers(api_key))
        if response.status_code >= 300:
            raise ProviderError(response.status_code, _message(response))
        payload = response.json()
        return [item["id"] for item in payload.get("data", []) if item.get("id")]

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
