"""provider kinds and the adapter contract

text to text only for now. the adapter protocol has two operations, list the
models this key can use and forward a chat completion. every implementation
talks openai wire format, so the gateway never learns which vendor it hit.
"""
import json
from enum import StrEnum
from typing import Any, Protocol


class ProviderKind(StrEnum):
    OPENAI_COMPATIBLE = "openai_compatible"


class ProviderError(Exception):
    """provider rejected the call. status and payload are passed back as is."""

    def __init__(self, status: int, message: str, payload: dict | None = None) -> None:
        super().__init__(message)
        self.status = status
        self.message = message
        self.payload = payload or {"error": {"message": message}}


class ProviderAdapter(Protocol):
    base_url: str

    async def list_models(self, api_key: str) -> list[dict[str, Any]]:
        """model records this account can use, as provider facts"""

    async def chat(self, api_key: str, body: dict[str, Any]) -> dict[str, Any]:
        """non streaming chat completion, openai response shape"""

    def stream(self, api_key: str, body: dict[str, Any]):
        """returns an async iterator over raw sse chunks"""


def usage_totals(payload: dict[str, Any]) -> dict[str, int]:
    """pull token counts out of an openai style usage block, tolerant of gaps"""
    usage = payload.get("usage") or {}
    return {
        "prompt_tokens": int(usage.get("prompt_tokens") or 0),
        "completion_tokens": int(usage.get("completion_tokens") or 0),
        "total_tokens": int(usage.get("total_tokens") or 0),
    }


def sse_error_frame(message: str, status: int = 502) -> bytes:
    """openai style error inside a stream, for failures after the first byte"""
    return f"data: {json.dumps({'error': {'message': message, 'status': status}})}\n\n".encode()
