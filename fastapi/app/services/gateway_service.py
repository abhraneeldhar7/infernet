"""forward a chat completion to the card's provider and record what it cost

every call runs the same six stages:

    resolve -> estimate -> reserve -> call -> meter -> settle

the estimate is booked before the provider is touched, and settle runs in a
finally block so a client that disconnects mid stream still writes a row. an
unrecorded request is free tokens, and that is the one outcome this module
exists to prevent.
"""
import json
import logging
import time
import uuid
from collections.abc import AsyncIterator
from datetime import datetime, timezone
from decimal import Decimal

from app.core.secrets import cipher
from app.models.entities import CostSource, UsageStatus
from app.providers.base import ProviderError, sse_error_frame
from app.providers.openai_compatible import OpenAICompatibleAdapter
from app.providers.registry import get_provider
from app.providers.usage import estimate_tokens, has_usage, normalize_usage
from app.services.pricing_service import cost_of, public_price
from app.services.usage_service import usage_service

logger = logging.getLogger(__name__)

_EMPTY_USAGE = {
    "input_tokens": 0,
    "output_tokens": 0,
    "cached_input_tokens": 0,
    "reasoning_tokens": 0,
    "cache_write_tokens": 0,
    "total_tokens": 0,
}


def new_request_id() -> str:
    return f"req_{uuid.uuid4().hex[:24]}"


def _adapter(provider: dict) -> OpenAICompatibleAdapter:
    info = get_provider(provider["provider_key"])
    return OpenAICompatibleAdapter(info.base_url)


def _api_key(provider: dict) -> str:
    return cipher().decrypt(provider["encrypted_key"])


def _locked_body(body: dict, model_id: str) -> dict:
    """the resolved model always wins over what the client sent"""
    return {**body, "model": model_id}


def _cost(price: dict | None, tokens: dict[str, int]) -> tuple[Decimal, CostSource]:
    """money and where it came from. an unpriced model is zero, not an error."""
    if price is None:
        return Decimal("0"), CostSource.UNPRICED
    return cost_of(price, tokens), CostSource.CALCULATED


async def complete(
    db,
    card: dict,
    provider: dict,
    body: dict,
    model_id: str,
    request_id: str,
    price: dict | None,
) -> dict:
    """non streaming call. the caller has already reserved the estimate."""
    started = time.perf_counter()
    started_at = datetime.now(timezone.utc)
    adapter = _adapter(provider)
    api_key = _api_key(provider)

    status = UsageStatus.OK
    http_status = 200
    error_code = None

    try:
        result = await adapter.chat(api_key, _locked_body(body, model_id))
    except ProviderError as exc:
        status, http_status, error_code = UsageStatus.ERROR, exc.status, "provider_error"
        await _record(db, card, provider, model_id, request_id, _EMPTY_USAGE, price,
                      status=status, http_status=http_status, error_code=error_code,
                      latency_ms=_elapsed(started), created_at=started_at)
        raise
    except Exception:
        await _record(db, card, provider, model_id, request_id, _EMPTY_USAGE, price,
                      status=UsageStatus.ERROR, http_status=502, error_code="provider_unreachable",
                      latency_ms=_elapsed(started), created_at=started_at)
        raise

    tokens = normalize_usage(result)
    finish_reason = _finish_reason(result)
    await _record(db, card, provider, model_id, request_id, tokens, price,
                  status=status, http_status=http_status, finish_reason=finish_reason,
                  latency_ms=_elapsed(started), created_at=started_at)
    return result


async def stream(
    db,
    card: dict,
    provider: dict,
    body: dict,
    model_id: str,
    request_id: str,
    price: dict | None,
) -> AsyncIterator[bytes]:
    """re-emits the provider stream unchanged and settles when it ends.

    usage is picked out of the frames as they pass. nothing is buffered, so
    the client keeps its streaming latency. a stream that dies before sending
    usage is recorded from a character estimate rather than as free.
    """
    started = time.perf_counter()
    started_at = datetime.now(timezone.utc)
    adapter = _adapter(provider)
    api_key = _api_key(provider)

    tokens = dict(_EMPTY_USAGE)
    text_parts: list[str] = []
    status = UsageStatus.OK
    error_code = None
    finish_reason = None
    started_streaming = False
    ttft_ms: int | None = None

    try:
        async for chunk in adapter.stream(api_key, _locked_body(body, model_id)):
            if not started_streaming:
                started_streaming = True
                ttft_ms = _elapsed(started)
            found, text, reason = _inspect_frame(chunk)
            if found:
                tokens = found
            if text:
                text_parts.append(text)
            if reason:
                finish_reason = reason
            yield chunk
    except ProviderError:
        status, error_code = UsageStatus.ERROR, "provider_error"
        raise
    except Exception as exc:  # noqa: BLE001, the client still needs a clean ending
        logger.warning("stream aborted for card %s: %s", card["card_id"], exc)
        status, error_code = UsageStatus.ABORTED, "stream_interrupted"
        if started_streaming:
            yield sse_error_frame("upstream stream interrupted")
        else:
            raise
    finally:
        final = tokens
        if final["total_tokens"] == 0:
            # the provider never sent usage, so bill from what was relayed
            prompt = _prompt_tokens(body)
            completion = estimate_tokens("".join(text_parts))
            final = {
                **_EMPTY_USAGE,
                "input_tokens": prompt,
                "output_tokens": completion,
                "total_tokens": prompt + completion,
            }
        await _record(db, card, provider, model_id, request_id, final, price,
                      status=status, http_status=200, error_code=error_code,
                      finish_reason=finish_reason, streamed=True,
                      latency_ms=_elapsed(started), ttft_ms=ttft_ms,
                      created_at=started_at)


async def _record(
    db,
    card: dict,
    provider: dict,
    model_id: str,
    request_id: str,
    tokens: dict[str, int],
    price: dict | None,
    **kwargs,
) -> None:
    """one ledger row. never raises: a failed insert must not break the call.

    settle is the last thing that happens, so a database fault here cannot
    leave the client without its answer.
    """
    cost, source = _cost(price, tokens)
    try:
        await usage_service.record(
            db,
            request_id=request_id,
            workspace_id=card["workspace_id"],
            card_id=card["card_id"],
            provider_id=provider["provider_id"],
            model_id=model_id,
            tokens=tokens,
            cost_usd=cost,
            price_snapshot=public_price(price) if price else None,
            cost_source=source,
            **kwargs,
        )
        await db.commit()
    except Exception:  # noqa: BLE001, the answer already went out
        await db.rollback()
        logger.exception("usage row failed for request %s", request_id)


async def blocked(db, card: dict, provider: dict, model_id: str, request_id: str, reason: str) -> None:
    """a request refused before the provider was called still gets a row"""
    try:
        await usage_service.record(
            db,
            request_id=request_id,
            workspace_id=card["workspace_id"],
            card_id=card["card_id"],
            provider_id=provider["provider_id"],
            model_id=model_id,
            tokens=_EMPTY_USAGE,
            cost_usd=Decimal("0"),
            cost_source=CostSource.UNPRICED,
            status=UsageStatus.LIMIT_BLOCKED,
            http_status=402,
            error_code=reason,
        )
        await db.commit()
    except Exception:  # noqa: BLE001
        await db.rollback()
        logger.exception("blocked row failed for request %s", request_id)


def _elapsed(started: float) -> int:
    return int((time.perf_counter() - started) * 1000)


def _finish_reason(payload: dict) -> str | None:
    choices = payload.get("choices")
    if isinstance(choices, list) and choices and isinstance(choices[0], dict):
        return choices[0].get("finish_reason")
    return None


def _prompt_tokens(body: dict) -> int:
    """rough prompt size, only used when a stream never reports usage"""
    characters = sum(
        len(str(message.get("content") or ""))
        for message in body.get("messages") or []
        if isinstance(message, dict)
    )
    return max(characters // 4, 1)


def _inspect_frame(chunk: bytes) -> tuple[dict | None, str, str | None]:
    """usage, text and finish reason out of one sse chunk, without buffering"""
    try:
        decoded = chunk.decode("utf-8", errors="ignore")
    except Exception:  # noqa: BLE001
        return None, "", None

    usage: dict | None = None
    text_parts: list[str] = []
    reason: str | None = None

    for line in decoded.splitlines():
        if not line.startswith("data: "):
            continue
        data = line[len("data: "):].strip()
        if not data or data == "[DONE]":
            continue
        try:
            payload = json.loads(data)
        except ValueError:
            continue
        if not isinstance(payload, dict):
            continue

        if has_usage(payload):
            usage = normalize_usage(payload)

        choices = payload.get("choices")
        if isinstance(choices, list) and choices and isinstance(choices[0], dict):
            choice = choices[0]
            if choice.get("finish_reason"):
                reason = choice["finish_reason"]
            delta = choice.get("delta")
            if isinstance(delta, dict) and delta.get("content"):
                text_parts.append(str(delta["content"]))

    return usage, "".join(text_parts), reason
