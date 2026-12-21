from fastapi import APIRouter, Depends, Response
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict
from sqlalchemy.ext.asyncio import AsyncSession

from app.endpoints.deps import GatewayCaller, get_gateway_caller
from app.core.database import get_db
from app.providers.openai_compatible import ProviderError
from app.services import gateway_service
from app.services.model_service import model_service
from app.services.provider_service import provider_service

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


@router.get("/models")
# public openai-compatible catalogue of every indexed model with full model info
async def list_models(response: Response, db: AsyncSession = Depends(get_db)) -> dict:
    models = await model_service.list_all(db)
    data = []
    for model in models:
        entry = model.model_dump(mode="json")
        entry.update(
            {
                "id": model.model_id,
                "object": "model",
                "created": int(model.created_at.timestamp()),
                "owned_by": model.provider_key,
            }
        )
        data.append(entry)
    response.headers["Cache-Control"] = "public, max-age=86400"
    return {"object": "list", "data": data}


@router.post("/chat/completions")
# openai-compatible chat completions with usage tracking and streaming
async def chat_completions(
    body: ChatBody,
    caller: GatewayCaller = Depends(get_gateway_caller),
    db: AsyncSession = Depends(get_db),
):
    payload = body.model_dump()
    if not payload.get("messages"):
        return _error(400, "messages is required", "messages_required")

    entries = caller.card.inference
    if not entries:
        return _error(400, "this card has no models configured", "model_required")

    requested = payload.get("model")
    selected = next(
        (entry for entry in entries if entry.model_id == requested),
        entries[0],
    ) if requested and requested != "auto" else entries[0]
    provider = caller.provider
    if selected.provider_id != provider.provider_id:
        resolved = await provider_service.get(db, selected.provider_id)
        if resolved is None or resolved.workspace_id != caller.card.workspace_id:
            return _error(503, "card provider missing", "provider_missing", "provider_error")
        provider = resolved
    model_id = selected.model_id

    if payload.get("stream"):
        return StreamingResponse(
            gateway_service.stream(db, caller.card, provider, payload, model_id),
            media_type="text/event-stream",
            headers={"X-Accel-Buffering": "no"},
        )

    try:
        result = await gateway_service.complete(db, caller.card, provider, payload, model_id)
    except ProviderError as exc:
        return _error(exc.status, exc.message, "provider_error", "provider_error")
    except Exception:  # noqa: BLE001, never leak a traceback to an app
        return _error(502, "provider unreachable", "provider_unreachable", "provider_error")

    return JSONResponse(content=result)
