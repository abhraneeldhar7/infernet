import logging
import math
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, Request, UploadFile, status
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

logger = logging.getLogger(__name__)

limiter = Limiter(key_func=get_remote_address)

_READ_CHUNK_BYTES = 64 * 1024


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def chunks(items: list[Any], size: int = 500) -> list[list[Any]]:
    """split a list into batches, mostly to stay under postgres parameter limits"""
    return [items[start:start + size] for start in range(0, len(items), size)]


def rate_limit_exceeded_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    retry_after = 60
    limit_item = getattr(exc.limit, "limit", exc.limit)
    get_expiry = getattr(limit_item, "get_expiry", None)
    if callable(get_expiry):
        expiry = get_expiry()
        if isinstance(expiry, (int, float)) and expiry > 0:
            retry_after = max(1, math.ceil(expiry))
    headers = {"Retry-After": str(retry_after)}
    if request.url.path.startswith("/v1/"):
        payload: dict[str, Any] = {
            "error": {
                "message": "rate limit exceeded",
                "type": "rate_limit_error",
                "code": "rate_limit_exceeded",
            }
        }
    else:
        payload = {"detail": "rate limit exceeded"}
    return JSONResponse(status_code=429, content=payload, headers=headers)


async def read_upload_limited(file: UploadFile, max_bytes: int) -> bytes:
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await file.read(_READ_CHUNK_BYTES)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"file must be under {max_bytes // (1024 * 1024)}MB",
            )
        chunks.append(chunk)
    return b"".join(chunks)
