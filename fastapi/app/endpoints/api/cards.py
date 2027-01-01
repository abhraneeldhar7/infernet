import uuid

from fastapi import APIRouter, status
from pydantic import BaseModel

from app.endpoints.deps import Auth, Session
from app.core.entity import Card
from app.core.access_control import require_access
from app.services.card_service import CardResponse, card_service, hide_card_key


class CardCreateResponse(BaseModel):
    card: CardResponse
    api_key: str


router = APIRouter(prefix="/cards", tags=["cards"])


@router.get("")
# list all cards in a workspace, optionally filtered by provider
async def list_cards(
    workspace_id: uuid.UUID,
    auth: Auth,
    db: Session,
    provider_id: uuid.UUID | None = None,
) -> list[CardResponse]:
    require_access(auth, str(workspace_id), "view-card")
    return await card_service.list_for_workspace(db, workspace_id, provider_id)


@router.post("", status_code=status.HTTP_201_CREATED)
# create a new card in a workspace; returns the card and a one-time api_key
async def create_card(
    payload: Card, auth: Auth, db: Session, workspace_id: uuid.UUID
) -> CardCreateResponse:
    require_access(auth, str(workspace_id), "create-card")

    card, api_key = await card_service.create(
        db,
        workspace_id,
        owner_id=payload.owner_id,
        name=payload.name,
        mode=payload.mode,
        allowed_provider_ids=payload.allowed_provider_ids,
        fixed_model_ids=payload.fixed_model_ids,
        status=payload.status,
        token_limit=payload.token_limit,
        token_limit_window=payload.token_limit_window,
    )
    return CardCreateResponse(card=card, api_key=api_key)


@router.get("/{card_id}")
# get a single card by id
async def read_card(card_id: uuid.UUID, auth: Auth, db: Session) -> CardResponse:
    card = await card_service.get_by_id(db, card_id)
    require_access(auth, str(card.workspace_id), "view-card")
    return hide_card_key([card])[0]


@router.patch("/{card_id}")
# update a card (name, model pin, quotas, status)
async def update_card(
    card_id: uuid.UUID, payload: Card, auth: Auth, db: Session
) -> CardResponse:
    card = await card_service.get_by_id(db, card_id)
    require_access(auth, str(card.workspace_id), "edit-card")
    allowed = {
        "name",
        "mode",
        "allowed_provider_ids",
        "fixed_model_ids",
        "status",
        "token_limit",
        "token_limit_window",
    }
    changes = {
        key: value
        for key, value in payload.model_dump(exclude_unset=True).items()
        if key in allowed
    }
    return await card_service.update(db, card, changes)


@router.post("/{card_id}/reset-key")
# replace a card api key and return the new key once
async def reset_card_key(
    card_id: uuid.UUID, auth: Auth, db: Session
) -> CardCreateResponse:
    card = await card_service.get_by_id(db, card_id)
    require_access(auth, str(card.workspace_id), "edit-card")
    card_details, api_key = await card_service.reset_key(db, card, actor_id=auth.user_id)
    return CardCreateResponse(card=card_details, api_key=api_key)


@router.delete("/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
# delete a card
async def delete_card(card_id: uuid.UUID, auth: Auth, db: Session) -> None:
    card = await card_service.get_by_id(db, card_id)
    require_access(auth, str(card.workspace_id), "delete-card")
    await card_service.delete(db, card)
