import uuid

from fastapi import APIRouter, status
from pydantic import BaseModel

from app.endpoints.deps import Auth, Session
from app.core.entity import Card
from app.services.access_control import require_access
from app.services.card_service import CardDetails, card_service


class CardCreateResponse(BaseModel):
    card: CardDetails
    api_key: str


router = APIRouter(prefix="/cards", tags=["cards"])


@router.get("")
# list all cards in a workspace, optionally filtered by provider
async def list_cards(
    workspace_id: uuid.UUID,
    auth: Auth,
    db: Session,
    provider_id: uuid.UUID | None = None,
) -> list[CardDetails]:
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
        inference=payload.inference,
        status=payload.status,
        token_limit=payload.token_limit,
        token_limit_window=payload.token_limit_window,
    )
    return CardCreateResponse(card=card, api_key=api_key)


@router.get("/{card_id}")
# get a single card by id
async def read_card(card_id: uuid.UUID, auth: Auth, db: Session) -> CardDetails:
    card = await card_service.get_card_with_usage(db, card_id)
    require_access(auth, str(card.workspace_id), "view-card")
    return card


@router.patch("/{card_id}")
# update a card (name, model pin, quotas, status)
async def update_card(card_id: uuid.UUID, payload: Card, auth: Auth, db: Session) -> CardDetails:
    card = await card_service.get_card_by_id(db, card_id)
    require_access(auth, str(card.workspace_id), "edit-card")
    changes = payload.model_dump(exclude_unset=True)
    changes.pop("card_id", None)
    changes.pop("workspace_id", None)
    changes.pop("key_hash", None)
    changes.pop("created_at", None)
    return await card_service.update(db, card, changes)


@router.delete("/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
# delete a card
async def delete_card(card_id: uuid.UUID, auth: Auth, db: Session) -> None:
    card = await card_service.get_card_by_id(db, card_id)
    require_access(auth, str(card.workspace_id), "delete-card")
    await card_service.delete(db, card)
