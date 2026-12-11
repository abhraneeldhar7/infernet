from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict
from sqlalchemy.ext.asyncio import AsyncSession

from app.endpoints.deps import GatewayCaller, get_gateway_caller
from app.core.database import AsyncSessionLocal, get_db
from app.providers.openai_compatible import ProviderError
from app.providers.providers import resolve_model
from app.services import gateway_service
from app.services.budget_service import budget_service
from app.services.model_service import model_service
from app.services.pricing_service import pricing_service
from app.services.usage_service import usage_service

router = APIRouter(prefix="/v1", tags=["gateway"])


class ChatBody(BaseModel):
    model_config = ConfigDict(extra="allow")

    model: str | None = None
    messages: list[dict]


def _error(status: int, message: str, code: str, error_type: str = "invalid_request_error") -> JSONResponse:
    return JSONResponse(
        status_code=status,
        content={"error": {"message": message, "type": error_type, "code": code}},
    )


def _headers(request_id: str, limits: dict) -> dict[str, str]:
    headers = {"x-infernet-request-id": request_id, "x-infernet-usage-usd": "0"}
    if limits.get("remaining_tokens") is not None:
        headers["x-infernet-budget-remaining-tokens"] = str(limits["remaining_tokens"])
    if limits.get("monthly_spent_usd") is not None:
        headers["x-infernet-spent-month-usd"] = str(limits["monthly_spent_usd"])
    return headers


async def _catalogue(db: AsyncSession, provider_key: str) -> list[str]:
    return [model.model_id for model in await model_service.list_for_provider(db, provider_key)]


@router.get("/models")
# list models available to the caller's card (openai-compatible format)
async def list_models(caller: GatewayCaller = Depends(get_gateway_caller)) -> dict:
    async with AsyncSessionLocal() as db:
        models = await _catalogue(db, caller.provider.provider_key)
    data = [{"id": model_id, "object": "model", "created": 0, "owned_by": caller.provider.provider_key} for model_id in models]
    return {"object": "list", "data": data}


@router.post("/chat/completions")
# openai-compatible chat completions with quota enforcement, usage tracking, and streaming
async def chat_completions(
    body: ChatBody,
    caller: GatewayCaller = Depends(get_gateway_caller),
    db: AsyncSession = Depends(get_db),
):
    payload = body.model_dump()
    if not payload.get("messages"):
        return _error(400, "messages is required", "messages_required")

    provider_key = caller.provider.provider_key
    models = await _catalogue(db, provider_key)
    model_id = resolve_model(provider_key, payload.get("model"), caller.card.model_id, models)
    if model_id is None:
        return _error(400, f"this card pins no model and {provider_key} lists none, send a model", "model_required")

    price = await pricing_service.resolve_price(db, model_id, provider_key)
    request_id = gateway_service.new_request_id()

    last_input = await usage_service.last_input_tokens(db, caller.card.card_id)
    admission = await budget_service.reserve(db, caller.card, budget_service.estimate(caller.card, payload, last_input))
    await db.commit()

    if not admission.allowed:
        await gateway_service.blocked(db, caller.card, caller.provider, model_id, request_id, admission.reason or "limit")
        return JSONResponse(
            status_code=402,
            content={
                "error": {
                    "message": "this card has used its token quota",
                    "type": "insufficient_quota",
                    "code": "token_quota_exceeded",
                }
            },
            headers=_headers(request_id, await budget_service.limits(db, caller.card)),
        )

    limits = await budget_service.limits(db, caller.card)

    if payload.get("stream"):
        return StreamingResponse(
            _stream_with_release(caller, payload, model_id, request_id, price, admission.reserved_tokens),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", **_headers(request_id, limits)},
        )

    try:
        result = await gateway_service.complete(db, caller.card, caller.provider, payload, model_id, request_id, price)
    except ProviderError as exc:
        return _error(exc.status, exc.message, "provider_error", "provider_error")
    except Exception:  # noqa: BLE001, never leak a traceback to an app
        return _error(502, "provider unreachable", "provider_unreachable", "provider_error")
    finally:
        await budget_service.release(db, caller.card.card_id, admission.reserved_tokens)
        await db.commit()

    return JSONResponse(content=result, headers=_headers(request_id, await budget_service.limits(db, caller.card)))


async def _stream_with_release(
    caller: GatewayCaller,
    payload: dict,
    model_id: str,
    request_id: str,
    price,
    reserved_tokens: int,
):
    async with AsyncSessionLocal() as stream_db:
        try:
            async for chunk in gateway_service.stream(
                stream_db, caller.card, caller.provider, payload, model_id, request_id, price
            ):
                yield chunk
        finally:
            try:
                await budget_service.release(stream_db, caller.card.card_id, reserved_tokens)
                await stream_db.commit()
            except Exception:  # noqa: BLE001, the sweep is the backstop
                await stream_db.rollback()
