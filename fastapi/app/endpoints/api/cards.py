import uuid

from fastapi import APIRouter, status

from app.endpoints.deps import Auth, Session
from app.core.schema import Card
from app.services.access_control import require_access
from app.services.card_service import card_service
from app.services.errors import NotFound
from app.services.provider_service import provider_service

router = APIRouter(prefix="/cards", tags=["cards"])


@router.get("")
# list all cards in a workspace
async def list_cards(workspace_id: uuid.UUID, auth: Auth, db: Session) -> list[Card]:
    require_access(auth, str(workspace_id), "view-card")
    return await card_service.list_for_workspace(db, workspace_id)


@router.post("", status_code=status.HTTP_201_CREATED)
# create a new card in a workspace; returns the card and a one-time api_key
async def create_card(
    payload: Card, auth: Auth, db: Session, workspace_id: uuid.UUID
) -> dict:
    require_access(auth, str(workspace_id), "create-card")
    provider = await provider_service.get(db, payload.provider_id)
    if provider is None:
        raise NotFound("provider not found")
    card, api_key = await card_service.create(db, workspace_id, payload, provider)
    return {"card": card, "api_key": api_key}


@router.get("/{card_id}")
# get a single card by id
async def read_card(card_id: uuid.UUID, auth: Auth, db: Session) -> Card:
    card = await card_service.get(db, card_id)
    require_access(auth, str(card.workspace_id), "view-card")
    return card


@router.patch("/{card_id}")
# update a card (name, model pin, quotas, status)
async def update_card(card_id: uuid.UUID, payload: Card, auth: Auth, db: Session) -> Card:
    card = await card_service.get(db, card_id)
    require_access(auth, str(card.workspace_id), "edit-card")
    provider = await provider_service.get(db, card.provider_id)
    if provider is None:
        raise NotFound("provider not found")
    return await card_service.update(db, card, payload, provider)


@router.delete("/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
# delete a card
async def delete_card(card_id: uuid.UUID, auth: Auth, db: Session) -> None:
    card = await card_service.get(db, card_id)
    require_access(auth, str(card.workspace_id), "delete-card")
    await card_service.delete(db, card_id)
