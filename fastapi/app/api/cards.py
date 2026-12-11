import uuid

from fastapi import APIRouter, Query, status

from app.api.deps import Auth, Session
from app.entities import Card
from app.services.access_control import require_access, require_row_access
from app.services.card_service import card_service
from app.services.provider_service import provider_service

router = APIRouter(prefix="/cards", tags=["cards"])


@router.get("")
async def list_cards(workspace_id: uuid.UUID, auth: Auth, db: Session) -> list[Card]:
    require_access(auth, str(workspace_id), "view")
    return await card_service.list_for_workspace(db, workspace_id)


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_card(
    payload: Card, auth: Auth, db: Session, workspace_id: uuid.UUID = Query()
) -> dict:
    require_access(auth, str(workspace_id), "create")
    provider = await provider_service.require_owned(db, payload.provider_id)
    if provider.workspace_id != workspace_id:
        require_row_access(auth, provider.workspace_id, "view")
    card, api_key = await card_service.create(db, workspace_id, payload, provider)
    return {"card": card.model_dump(), "api_key": api_key}


@router.get("/{card_id}")
async def read_card(card_id: uuid.UUID, auth: Auth, db: Session) -> Card:
    card = await card_service.get(db, card_id)
    require_row_access(auth, card.workspace_id, "view")
    return card


@router.patch("/{card_id}")
async def update_card(card_id: uuid.UUID, payload: Card, auth: Auth, db: Session) -> Card:
    card = await card_service.get(db, card_id)
    require_row_access(auth, card.workspace_id, "edit")
    provider = await provider_service.require_owned(db, card.provider_id)
    return await card_service.update(db, card, payload, provider)


@router.delete("/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_card(card_id: uuid.UUID, auth: Auth, db: Session) -> None:
    card = await card_service.get(db, card_id)
    require_row_access(auth, card.workspace_id, "delete")
    await card_service.delete(db, card_id)
