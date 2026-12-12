import json
from collections.abc import AsyncIterator
from typing import Any

import httpx

_client: httpx.AsyncClient | None = None


def http_client() -> httpx.AsyncClient:
    """one pooled client for every provider, keeps connections warm"""
    global _client
    if _client is None or _client.is_closed:
        _client = httpx.AsyncClient()
    return _client


async def close_http() -> None:
    global _client
    if _client is not None and not _client.is_closed:
        await _client.aclose()
    _client = None


class ProviderError(Exception):
    """provider rejected the call. status and payload are passed back as is."""

    def __init__(self, status: int, message: str, payload: dict | None = None) -> None:
        super().__init__(message)
        self.status = status
        self.message = message
        self.payload = payload or {"error": {"message": message}}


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

    async def chat(self, api_key: str, body: dict[str, Any]) -> dict[str, Any]:
        response = await http_client().post(
            f"{self.base_url}/chat/completions",
            headers=self._headers(api_key),
            json={**body, "stream": False},
            timeout=self.timeout,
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
        async with http_client().stream(
            "POST",
            f"{self.base_url}/chat/completions",
            headers=self._headers(api_key),
            json=payload,
            timeout=self.timeout,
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


def sse_error_frame(message: str, status: int = 502) -> bytes:
    """openai style error inside a stream, for failures after the first byte"""
    return f"data: {json.dumps({'error': {'message': message, 'status': status}})}\n\n".encode()
