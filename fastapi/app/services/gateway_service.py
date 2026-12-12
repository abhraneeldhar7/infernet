import json
import logging
import time
from collections.abc import AsyncIterator
from decimal import Decimal, InvalidOperation

from app.core.crypto import cipher
from utils.helpers import utcnow
from app.core.schema import Card, CostSource, ModelPrice, UsageStatus, UserProvider
from app.providers.openai_compatible import OpenAICompatibleAdapter, ProviderError, sse_error_frame
from app.providers.providers import get_provider
from app.providers.usage import estimate_tokens, has_usage, normalize_usage
from app.services.errors import InvalidProvider
from app.services.pricing_service import cost_of, pricing_service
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


def _adapter(provider: UserProvider) -> OpenAICompatibleAdapter:
    info = get_provider(provider.provider_key)
    if info is None:
        raise InvalidProvider(f"unsupported provider {provider.provider_key}")
    return OpenAICompatibleAdapter(info.base_url)


def _api_key(provider: UserProvider) -> str:
    return cipher().decrypt(provider.encrypted_key)


def _locked_body(body: dict, model_id: str) -> dict:
    """the resolved model always wins over what the client sent"""
    return {**body, "model": model_id}


def _cost(price: ModelPrice | None, tokens: dict[str, int]) -> tuple[Decimal, CostSource]:
    """money and where it came from. an unpriced model is zero, not an error."""
    if price is None:
        return Decimal("0"), CostSource.UNPRICED
    return cost_of(price, tokens), CostSource.CALCULATED


def _reported_cost(payload: dict) -> Decimal | None:
    """usd a provider says it charged, only openrouter reports it"""
    usage = payload.get("usage")
    if not isinstance(usage, dict):
        return None
    value = usage.get("cost")
    if value is None:
        return None
    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError):
        return None


async def complete(
    db,
    card: Card,
    provider: UserProvider,
    body: dict,
    model_id: str,
) -> dict:
    """non streaming call. usage and cost are settled after the provider answers."""
    started = time.perf_counter()
    started_at = utcnow()
    adapter = _adapter(provider)
    api_key = _api_key(provider)

    try:
        result = await adapter.chat(api_key, _locked_body(body, model_id))
    except ProviderError as exc:
        await _record(db, card, provider, model_id, _EMPTY_USAGE,
                      status=UsageStatus.ERROR, http_status=exc.status, error_code="provider_error",
                      latency_ms=_elapsed(started), created_at=started_at)
        raise
    except Exception:
        await _record(db, card, provider, model_id, _EMPTY_USAGE,
                      status=UsageStatus.ERROR, http_status=502, error_code="provider_unreachable",
                      latency_ms=_elapsed(started), created_at=started_at)
        raise

    await _record(db, card, provider, model_id, normalize_usage(result),
                  reported_cost=_reported_cost(result),
                  status=UsageStatus.OK, http_status=200, finish_reason=_finish_reason(result),
                  latency_ms=_elapsed(started), created_at=started_at)
    return result


async def stream(
    db,
    card: Card,
    provider: UserProvider,
    body: dict,
    model_id: str,
) -> AsyncIterator[bytes]:
    """re-emits the provider stream unchanged and settles when it ends.

    usage is picked out of the frames as they pass. nothing is buffered, so
    the client keeps its streaming latency. a stream that dies before sending
    usage is recorded from a character estimate rather than as free.
    """
    started = time.perf_counter()
    started_at = utcnow()
    adapter = _adapter(provider)
    api_key = _api_key(provider)

    tokens = dict(_EMPTY_USAGE)
    reported_cost: Decimal | None = None
    text_parts: list[str] = []
    status = UsageStatus.OK
    error_code = None
    finish_reason = None
    started_streaming = False

    try:
        async for chunk in adapter.stream(api_key, _locked_body(body, model_id)):
            if not started_streaming:
                started_streaming = True
            found, text, reason, cost = _inspect_frame(chunk)
            if found:
                tokens = found
            if text:
                text_parts.append(text)
            if reason:
                finish_reason = reason
            if cost is not None:
                reported_cost = cost
            yield chunk
    except ProviderError:
        status, error_code = UsageStatus.ERROR, "provider_error"
        raise
    except Exception as exc:  # noqa: BLE001, the client still needs a clean ending
        logger.warning("stream aborted for card %s: %s", card.card_id, exc)
        status, error_code = UsageStatus.ABORTED, "stream_interrupted"
        if started_streaming:
            yield sse_error_frame("upstream stream interrupted")
        else:
            raise
    finally:
        final = tokens
        if final["total_tokens"] == 0:
            prompt = _prompt_tokens(body)
            completion = estimate_tokens("".join(text_parts))
            final = {
                **_EMPTY_USAGE,
                "input_tokens": prompt,
                "output_tokens": completion,
                "total_tokens": prompt + completion,
            }
        await _record(db, card, provider, model_id, final,
                      reported_cost=reported_cost,
                      status=status, http_status=200, error_code=error_code,
                      finish_reason=finish_reason, streamed=True,
                      latency_ms=_elapsed(started), created_at=started_at)


async def _record(
    db,
    card: Card,
    provider: UserProvider,
    model_id: str,
    tokens: dict[str, int],
    reported_cost: Decimal | None = None,
    **kwargs,
) -> None:
    """one ledger row. never raises: a failed insert must not break the call.

    settle is the last thing that happens, so a database fault here cannot
    leave the client without its answer.
    """
    try:
        if reported_cost is not None:
            cost, source = reported_cost, CostSource.REPORTED
        else:
            price = await pricing_service.resolve_price(db, model_id, provider.provider_key)
            cost, source = _cost(price, tokens)
        await usage_service.record(
            db,
            workspace_id=card.workspace_id,
            card_id=card.card_id,
            provider_id=provider.provider_id,
            model_id=model_id,
            tokens=tokens,
            cost_usd=cost,
            cost_source=source,
            **kwargs,
        )
        await db.commit()
    except Exception:  # noqa: BLE001, the answer already went out
        await db.rollback()
        logger.exception("usage row failed")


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


def _inspect_frame(chunk: bytes) -> tuple[dict | None, str, str | None, Decimal | None]:
    """usage, text, finish reason and reported cost from one sse chunk, without buffering"""
    try:
        decoded = chunk.decode("utf-8", errors="ignore")
    except Exception:  # noqa: BLE001
        return None, "", None, None

    usage: dict | None = None
    text_parts: list[str] = []
    reason: str | None = None
    cost: Decimal | None = None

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
            found = _reported_cost(payload)
            if found is not None:
                cost = found

        choices = payload.get("choices")
        if isinstance(choices, list) and choices and isinstance(choices[0], dict):
            choice = choices[0]
            if choice.get("finish_reason"):
                reason = choice["finish_reason"]
            delta = choice.get("delta")
            if isinstance(delta, dict) and delta.get("content"):
                text_parts.append(str(delta["content"]))

    return usage, "".join(text_parts), reason, cost
