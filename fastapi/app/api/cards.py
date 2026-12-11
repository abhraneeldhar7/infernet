"""card routes and the scraped model index

a card's limit is stored in tokens. the api accepts a limit in dollars as
well, because that is the unit a user thinks in, and converts it once against
the card's pinned model. the conversion needs a model to price against, so a
usd limit on a card with no model is rejected rather than silently stored as a
number that means nothing.
"""
import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import CurrentUser, get_current_user, require_delete, require_edit, require_write, require_workspace
from app.core.database import get_db
from app.schemas.entities import CardCreate, CardCreateOut, CardOut, CardUpdate, ModelOut, Reply
from app.services import card_service, model_service, provider_service
from app.services.audit_service import audit_service
from app.services.errors import AppError
from app.services.pricing_service import pricing_service

router = APIRouter(prefix="/workspaces/{workspace_id}/cards", tags=["cards"])


class LimitNeedsModel(AppError):
    """a dollar limit cannot be converted without a model to price against"""

    status = 400


async def _quotas(
    db: AsyncSession,
    provider_key: str,
    model_id: str | None,
    usd_daily: float | None,
    usd_monthly: float | None,
    tokens_daily: int | None,
    tokens_monthly: int | None,
) -> tuple[int | None, int | None]:
    """turn the limit a user typed into the token quota that gets enforced.

    tokens win when both are sent, because they are already the stored unit.
    usd is converted here and never stored.
    """
    if tokens_daily is not None or tokens_monthly is not None:
        return tokens_daily, tokens_monthly

    if usd_daily is None and usd_monthly is None:
        return None, None

    if not model_id:
        raise LimitNeedsModel("a dollar limit needs a model on the card, set model_id or send a token quota")

    price = await pricing_service.resolve_price(db, model_id, provider_key)
    if price is None:
        raise LimitNeedsModel(f"model {model_id} has no price, send a token quota instead")

    daily = pricing_service.tokens_for_budget(price, usd_daily) if usd_daily else None
    monthly = pricing_service.tokens_for_budget(price, usd_monthly) if usd_monthly else None
    return daily, monthly


@router.get("", response_model=list[CardOut])
async def list_cards(
    workspace_id: uuid.UUID = Depends(require_workspace),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    return await card_service.list_for_workspace(db, workspace_id)


@router.post("", response_model=CardCreateOut, status_code=201)
async def create_card(
    payload: CardCreate,
    workspace_id: uuid.UUID = Depends(require_write),
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """api_key appears in this response once and is never stored in plaintext"""
    provider = await provider_service.require_owned(db, workspace_id, payload.provider_id)

    daily, monthly = await _quotas(
        db,
        provider["provider_key"],
        payload.model_id,
        payload.budget_usd_daily,
        payload.budget_usd_monthly,
        payload.token_quota_daily,
        payload.token_quota_monthly,
    )

    card, api_key = await card_service.create(
        db,
        workspace_id,
        current_user.user_id,
        payload.name,
        payload.provider_id,
        payload.model_id,
        daily,
        monthly,
        payload.max_output_tokens,
        payload.soft_threshold_pct,
    )
    await audit_service.write(
        db,
        workspace_id=workspace_id,
        entity_type="card",
        entity_id=card["card_id"],
        action="created",
        actor_id=current_user.user_id,
        changes={
            "name": payload.name,
            "model_id": payload.model_id,
            "token_quota_daily": daily,
            "token_quota_monthly": monthly,
        },
    )
    return {"card": card, "api_key": api_key}


@router.get("/{card_id}", response_model=CardOut)
async def read_card(
    card_id: uuid.UUID,
    workspace_id: uuid.UUID = Depends(require_workspace),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await card_service.get_owned(db, workspace_id, card_id)


@router.patch("/{card_id}", response_model=CardOut)
async def update_card(
    card_id: uuid.UUID,
    payload: CardUpdate,
    workspace_id: uuid.UUID = Depends(require_edit),
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    card = await card_service.get_owned(db, workspace_id, card_id)
    provider = await provider_service.require_owned(db, workspace_id, card["provider_id"])

    changes: dict = {}
    if payload.name is not None:
        changes["name"] = payload.name
    if payload.status is not None:
        changes["status"] = payload.status
    if payload.model_id is not None:
        changes["model_id"] = payload.model_id or None
    if payload.max_output_tokens is not None:
        changes["max_output_tokens"] = payload.max_output_tokens
    if payload.soft_threshold_pct is not None:
        changes["soft_threshold_pct"] = payload.soft_threshold_pct

    if (
        payload.budget_usd_daily is not None
        or payload.budget_usd_monthly is not None
        or payload.token_quota_daily is not None
        or payload.token_quota_monthly is not None
    ):
        model_id = changes.get("model_id", card["model_id"])
        daily, monthly = await _quotas(
            db,
            provider["provider_key"],
            model_id,
            payload.budget_usd_daily,
            payload.budget_usd_monthly,
            payload.token_quota_daily,
            payload.token_quota_monthly,
        )
        if daily is not None:
            changes["token_quota_daily"] = daily
        if monthly is not None:
            changes["token_quota_monthly"] = monthly

    updated = await card_service.set_limits(db, card_id, changes)
    await audit_service.write(
        db,
        workspace_id=workspace_id,
        entity_type="card",
        entity_id=card_id,
        action="updated",
        actor_id=current_user.user_id,
        changes=changes,
    )
    return updated


@router.delete("/{card_id}", response_model=Reply)
async def delete_card(
    card_id: uuid.UUID,
    workspace_id: uuid.UUID = Depends(require_delete),
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Reply:
    card = await card_service.get_owned(db, workspace_id, card_id)
    await card_service.delete(db, card_id)
    await audit_service.write(
        db,
        workspace_id=workspace_id,
        entity_type="card",
        entity_id=card["card_id"],
        action="deleted",
        actor_id=current_user.user_id,
        changes={"name": card["name"]},
    )
    return Reply(detail="card deleted")


models_router = APIRouter(prefix="/workspaces/{workspace_id}/models", tags=["models"])


@models_router.get("", response_model=list[ModelOut])
async def list_workspace_models(
    workspace_id: uuid.UUID = Depends(require_workspace),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    """the whole scraped index for this workspace"""
    return await model_service.list_for_workspace(db, workspace_id)
