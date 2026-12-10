"""openai compatible gateway. apps authenticate with the api-key header only,
never with a user session token.

the model for a request comes from the request, then the card, then the
provider default, which is what let an openai compatible client work without
being told a model. the card still wins when it pins one.

every response carries x-infernet-* headers so an app can show what it spent
without a second call. a blocked request carries them too, at zero.
"""
from decimal import Decimal

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse, StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import GatewayCaller, get_gateway_caller
from app.core.database import AsyncSessionLocal, get_db
from app.providers.base import ProviderError
from app.providers.registry import NoModelResolved, resolve_model
from app.schemas.entities import GatewayModel, GatewayModelList, JsonBody
from app.services import gateway_service, model_service
from app.services.budget_service import budget_service
from app.services.pricing_service import pricing_service
from app.services.usage_service import usage_service

router = APIRouter(prefix="/v1", tags=["gateway"])


def _error(status: int, message: str, code: str, error_type: str = "invalid_request_error") -> JSONResponse:
    return JSONResponse(
        status_code=status,
        content={"error": {"message": message, "type": error_type, "code": code}},
    )


def _headers(request_id: str, cost: Decimal, limits: dict) -> dict[str, str]:
    headers = {
        "x-infernet-request-id": request_id,
        "x-infernet-usage-usd": str(cost),
    }
    remaining = limits.get("remaining_tokens")
    if remaining is not None:
        headers["x-infernet-budget-remaining-tokens"] = str(remaining)
    monthly = limits.get("monthly_spent_usd")
    if monthly is not None:
        headers["x-infernet-spent-month-usd"] = str(monthly)
    return headers


@router.get("/models", response_model=GatewayModelList)
async def list_models(caller: GatewayCaller = Depends(get_gateway_caller)) -> dict:
    """only what this card can serve, so a client never sees another card's models"""
    async with AsyncSessionLocal() as db:
        rows = await model_service.list_for_provider(db, caller.card["provider_id"])

    owned = caller.provider["provider_key"]
    model_ids = sorted({row["model_id"] for row in rows})
    data = [GatewayModel(id=model_id, owned_by=owned) for model_id in model_ids]
    return GatewayModelList(data=data).model_dump()


@router.post("/chat/completions")
async def chat_completions(
    body: JsonBody,
    caller: GatewayCaller = Depends(get_gateway_caller),
    db: AsyncSession = Depends(get_db),
):
    """streaming and non streaming. the card's model wins when it has one."""
    payload = body.raw()
    if not payload.get("messages"):
        return _error(400, "messages is required", "messages_required")

    available = [
        row["model_id"] for row in await model_service.list_for_provider(db, caller.card["provider_id"])
    ]
    try:
        model_id = resolve_model(
            caller.provider["provider_key"],
            payload.get("model"),
            caller.card.get("model_id"),
            available,
        )
    except NoModelResolved as exc:
        return _error(400, str(exc), "model_required")

    price = await pricing_service.resolve_price(db, model_id, caller.provider["provider_key"])
    request_id = gateway_service.new_request_id()

    last_input = await usage_service.last_input_tokens(db, caller.card["card_id"])
    estimate = budget_service.estimate(caller.card, payload, last_input)
    admission = await budget_service.reserve(db, caller.card, estimate)
    await db.commit()

    if not admission.allowed:
        await gateway_service.blocked(db, caller.card, caller.provider, model_id, request_id, admission.reason or "limit")
        limits = await budget_service.limits(db, caller.card)
        return JSONResponse(
            status_code=402,
            content={
                "error": {
                    "message": "this card has used its token quota",
                    "type": "insufficient_quota",
                    "code": "token_quota_exceeded",
                }
            },
            headers=_headers(request_id, Decimal("0"), limits),
        )

    limits = await budget_service.limits(db, caller.card)

    if payload.get("stream"):
        return StreamingResponse(
            _stream_with_release(
                caller, payload, model_id, request_id, price, admission.reserved_tokens
            ),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "X-Accel-Buffering": "no",
                **_headers(request_id, Decimal("0"), limits),
            },
        )

    try:
        result = await gateway_service.complete(db, caller.card, caller.provider, payload, model_id, request_id, price)
    except ProviderError as exc:
        return _error(exc.status, exc.message, "provider_error", "provider_error")
    except Exception:  # noqa: BLE001, never leak a traceback to an app
        return _error(502, "provider unreachable", "provider_unreachable", "provider_error")
    finally:
        await budget_service.release(db, caller.card["card_id"], admission.reserved_tokens)
        await db.commit()

    limits = await budget_service.limits(db, caller.card)
    return JSONResponse(content=result, headers=_headers(request_id, Decimal("0"), limits))


async def _stream_with_release(
    caller: GatewayCaller,
    payload: dict,
    model_id: str,
    request_id: str,
    price: dict | None,
    reserved_tokens: int,
):
    """run the stream and give the reservation back when it ends, however it ends"""
    async with AsyncSessionLocal() as stream_db:
        try:
            async for chunk in gateway_service.stream(
                stream_db, caller.card, caller.provider, payload, model_id, request_id, price
            ):
                yield chunk
        finally:
            try:
                await budget_service.release(stream_db, caller.card["card_id"], reserved_tokens)
                await stream_db.commit()
            except Exception:  # noqa: BLE001, the sweep is the backstop
                await stream_db.rollback()
