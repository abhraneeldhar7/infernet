import json
import logging
import time
from collections.abc import AsyncIterator
from decimal import Decimal, InvalidOperation

from app.core import entity
from app.core.crypto import cipher
from app.providers.openai_compatible import OpenAICompatibleAdapter, ProviderError, sse_error_frame
from app.providers.providers import get_provider
from app.providers.usage import _EMPTY_USAGE, has_usage, normalize_usage
from app.core.errors import InvalidProvider
from app.services.pricing_service import cost_of, pricing_service
from app.services.routing_service import InferenceTarget
from app.services.usage_service import usage_service
from utils.helpers import utcnow

logger = logging.getLogger(__name__)


def _adapter(provider: entity.UserProvider) -> OpenAICompatibleAdapter:
    info = get_provider(provider.provider_key)
    if info is None:
        raise InvalidProvider(f"unsupported provider {provider.provider_key}")
    return OpenAICompatibleAdapter(info.base_url)


def _api_key(provider: entity.UserProvider) -> str | None:
    if provider.encrypted_key is None:
        return None
    return cipher().decrypt(provider.encrypted_key)


def _locked_body(body: dict, model_key: str) -> dict:
    """the resolved model always wins over what the client sent"""
    return {**body, "model": model_key}


def _cost(price: entity.Model | None, tokens: dict[str, int]) -> tuple[Decimal, entity.CostSource]:
    """money and where it came from. an unpriced model is zero, not an error."""
    if price is None:
        return Decimal("0"), entity.CostSource.UNPRICED
    return cost_of(price, tokens), entity.CostSource.CALCULATED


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
    card: entity.Card,
    provider: entity.UserProvider,
    body: dict,
    model: entity.Model,
) -> dict:
    """non streaming call. usage and cost are settled after the provider answers."""
    started = time.perf_counter()
    started_at = utcnow()
    adapter = _adapter(provider)
    api_key = _api_key(provider)

    try:
        result = await adapter.chat(api_key, _locked_body(body, model.model_key))
    except ProviderError as exc:
        await _record(db, card, provider, model, _EMPTY_USAGE,
                      status=entity.UsageStatus.ERROR, http_status=exc.status, error_code="provider_error",
                      latency_ms=_elapsed(started), created_at=started_at)
        raise
    except Exception:
        await _record(db, card, provider, model, _EMPTY_USAGE,
                      status=entity.UsageStatus.ERROR, http_status=502, error_code="provider_unreachable",
                      latency_ms=_elapsed(started), created_at=started_at)
        raise

    await _record(db, card, provider, model, normalize_usage(result),
                  reported_cost=_reported_cost(result),
                  status=entity.UsageStatus.OK, http_status=200, finish_reason=_finish_reason(result),
                  latency_ms=_elapsed(started), created_at=started_at)
    return result


async def stream(
    db,
    card: entity.Card,
    provider: entity.UserProvider,
    body: dict,
    model: entity.Model,
) -> AsyncIterator[bytes]:
    """re-emits the provider stream unchanged and settles when it ends.

    usage is picked out of the frames as they pass. nothing is buffered, so
    the client keeps its streaming latency. a stream that ends without usage
    is recorded with zero usage.
    """
    started = time.perf_counter()
    started_at = utcnow()
    adapter = _adapter(provider)
    api_key = _api_key(provider)

    tokens = dict(_EMPTY_USAGE)
    reported_cost: Decimal | None = None
    status = entity.UsageStatus.OK
    error_code = None
    finish_reason = None
    started_streaming = False

    try:
        async for chunk in adapter.stream(api_key, _locked_body(body, model.model_key)):
            if not started_streaming:
                started_streaming = True
            found, reason, cost = _inspect_frame(chunk)
            if found:
                tokens = found
            if reason:
                finish_reason = reason
            if cost is not None:
                reported_cost = cost
            yield chunk
    except ProviderError:
        status, error_code = entity.UsageStatus.ERROR, "provider_error"
        raise
    except Exception as exc:  # noqa: BLE001, the client still needs a clean ending
        logger.warning("stream aborted for card %s: %s", card.card_id, exc)
        status, error_code = entity.UsageStatus.ABORTED, "stream_interrupted"
        if started_streaming:
            yield sse_error_frame("upstream stream interrupted")
        else:
            raise
    finally:
        await _record(db, card, provider, model, tokens,
                      reported_cost=reported_cost,
                      status=status, http_status=200, error_code=error_code,
                      finish_reason=finish_reason, streamed=True,
                      latency_ms=_elapsed(started), created_at=started_at)


async def record_limit_blocked(
    card: entity.Card,
    provider: entity.UserProvider,
    model: entity.Model,
) -> None:
    try:
        await usage_service.record(
            workspace_id=card.workspace_id,
            card_id=card.card_id,
            provider_id=provider.provider_id,
            model_id=model.model_id,
            tokens={},
            cost_usd=Decimal("0"),
            window=card.token_limit_window,
            cost_source=entity.CostSource.UNPRICED,
            status=entity.UsageStatus.LIMIT_BLOCKED,
            http_status=429,
            error_code="token_limit_exceeded",
        )
    except Exception:  # noqa: BLE001
        logger.exception("limit blocked usage row failed")


async def _record(
    db,
    card: entity.Card,
    provider: entity.UserProvider,
    model: entity.Model,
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
            cost, source = reported_cost, entity.CostSource.REPORTED
        else:
            price = await pricing_service.resolve_price(db, model.model_id)
            cost, source = _cost(price, tokens)
        await usage_service.record(
            workspace_id=card.workspace_id,
            card_id=card.card_id,
            provider_id=provider.provider_id,
            model_id=model.model_id,
            tokens=tokens,
            cost_usd=cost,
            window=card.token_limit_window,
            cost_source=source,
            **kwargs,
        )
    except Exception:  # noqa: BLE001, the answer already went out
        logger.exception("usage row failed")


def can_fallback(exc: Exception) -> bool:
    if not isinstance(exc, ProviderError):
        return True
    return exc.status in {401, 402, 403, 404, 408, 429} or exc.status >= 500


async def stream_targets(
    db,
    card: entity.Card,
    targets: list[InferenceTarget],
    body: dict,
) -> AsyncIterator[bytes]:
    """try each target until one starts streaming or every target fails"""
    last_error: Exception | None = None
    for target in targets:
        started = False
        try:
            async for chunk in stream(
                db, card, target.provider, body, target.model
            ):
                started = True
                yield chunk
            return
        except ProviderError as exc:
            if started or not can_fallback(exc):
                yield sse_error_frame(exc.message, exc.status)
                return
            last_error = exc
        except Exception:
            if started:
                yield sse_error_frame("upstream stream interrupted")
                return
            last_error = None

    if isinstance(last_error, ProviderError):
        yield sse_error_frame(last_error.message, last_error.status)
    else:
        yield sse_error_frame("provider unreachable", 502)


def _elapsed(started: float) -> int:
    return int((time.perf_counter() - started) * 1000)


def _finish_reason(payload: dict) -> str | None:
    choices = payload.get("choices")
    if isinstance(choices, list) and choices and isinstance(choices[0], dict):
        return choices[0].get("finish_reason")
    return None


def _inspect_frame(chunk: bytes) -> tuple[dict | None, str | None, Decimal | None]:
    """usage, finish reason and reported cost from one sse chunk, without buffering"""
    try:
        decoded = chunk.decode("utf-8", errors="ignore")
    except Exception:  # noqa: BLE001
        return None, None, None

    usage: dict | None = None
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

    return usage, reason, cost
