import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Query, status
from pydantic import BaseModel

from app.api.deps import Auth, Session
from app.entities import Card, Model, SystemLog, UsageLog
from app.services.access_control import require_access
from app.services.audit_service import audit_service
from app.services.budget_service import budget_service
from app.services.card_service import card_service
from app.services.model_service import model_service
from app.services.provider_service import provider_service
from app.services.usage_service import usage_service

router = APIRouter(prefix="/workspaces/{workspace_id}/cards", tags=["cards"])
models_router = APIRouter(prefix="/workspaces/{workspace_id}/models", tags=["models"])

RangeQuery = Annotated[str, Query(pattern="^(1h|today|7d|30d)$")]


class UsageSummary(BaseModel):
    card_id: uuid.UUID
    range: str
    since: datetime
    cost_usd: Decimal
    total_tokens: int
    input_tokens: int
    output_tokens: int
    cached_input_tokens: int
    reasoning_tokens: int
    requests: int
    remaining_tokens: int | None = None
    token_quota_daily: int | None = None
    token_quota_monthly: int | None = None
    soft_threshold_pct: int = 80


@router.get("")
async def list_cards(workspace_id: uuid.UUID, auth: Auth, db: Session) -> list[Card]:
    require_access(auth, str(workspace_id), "view")
    return await card_service.list_for_workspace(db, workspace_id)


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_card(workspace_id: uuid.UUID, payload: Card, auth: Auth, db: Session) -> dict:
    require_access(auth, str(workspace_id), "create")
    provider = await provider_service.require_owned(db, workspace_id, payload.provider_id)
    card, api_key = await card_service.create(db, workspace_id, payload, provider)
    return {"card": card.model_dump(), "api_key": api_key}


@router.get("/{card_id}")
async def read_card(card_id: uuid.UUID, workspace_id: uuid.UUID, auth: Auth, db: Session) -> Card:
    require_access(auth, str(workspace_id), "view")
    return await card_service.get_owned(db, workspace_id, card_id)


@router.patch("/{card_id}")
async def update_card(card_id: uuid.UUID, workspace_id: uuid.UUID, payload: Card, auth: Auth, db: Session) -> Card:
    require_access(auth, str(workspace_id), "edit")
    card = await card_service.get_owned(db, workspace_id, card_id)
    provider = await provider_service.require_owned(db, workspace_id, card.provider_id)
    return await card_service.update(db, card, payload, provider)


@router.delete("/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_card(card_id: uuid.UUID, workspace_id: uuid.UUID, auth: Auth, db: Session) -> None:
    require_access(auth, str(workspace_id), "delete")
    await card_service.get_owned(db, workspace_id, card_id)
    await card_service.delete(db, card_id)


@router.get("/{card_id}/usage", response_model=UsageSummary)
async def card_usage(
    card_id: uuid.UUID, workspace_id: uuid.UUID, auth: Auth, db: Session, range: RangeQuery = "today"
) -> dict:
    require_access(auth, str(workspace_id), "view")
    card = await card_service.get_owned(db, workspace_id, card_id)
    limits = await budget_service.limits(db, card)
    return {
        "card_id": card.card_id,
        **await usage_service.summary(db, card.card_id, range),
        "remaining_tokens": limits["remaining_tokens"],
        "token_quota_daily": card.token_quota_daily,
        "token_quota_monthly": card.token_quota_monthly,
        "soft_threshold_pct": card.soft_threshold_pct,
    }


@router.get("/{card_id}/usage/logs", response_model=list[UsageLog])
async def card_usage_logs(
    card_id: uuid.UUID,
    workspace_id: uuid.UUID,
    auth: Auth,
    db: Session,
    range: RangeQuery = "today",
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[UsageLog]:
    require_access(auth, str(workspace_id), "view")
    await card_service.get_owned(db, workspace_id, card_id)
    return await usage_service.logs(db, card_id, range, limit)


@router.get("/{card_id}/history", response_model=list[SystemLog])
async def card_history(card_id: uuid.UUID, workspace_id: uuid.UUID, auth: Auth, db: Session) -> list[SystemLog]:
    require_access(auth, str(workspace_id), "view")
    await card_service.get_owned(db, workspace_id, card_id)
    return await audit_service.list_for_entity(db, "card", card_id)


@models_router.get("")
async def list_workspace_models(workspace_id: uuid.UUID, auth: Auth, db: Session) -> list[Model]:
    require_access(auth, str(workspace_id), "view")
    return await model_service.list_for_workspace(db, workspace_id)
