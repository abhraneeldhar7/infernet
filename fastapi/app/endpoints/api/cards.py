import uuid

from fastapi import APIRouter, status
from pydantic import BaseModel, Field

from app.endpoints.deps import Auth, Session
from app.core.schema import Card, CardInference, CardStatus, TokenLimitWindow
from app.services.access_control import require_access
from app.services.card_service import CardWithUsage, card_service
from utils.limits import CARD_MODEL_ID_MAX, CARD_NAME_MAX, CARD_NAME_MIN


class CardInferenceInput(BaseModel):
    provider_id: uuid.UUID
    model_id: str = Field(max_length=CARD_MODEL_ID_MAX)


class CardCreate(BaseModel):
    owner_id: str
    name: str = Field(min_length=CARD_NAME_MIN, max_length=CARD_NAME_MAX)
    inference: list[CardInferenceInput] = Field(min_length=1)
    status: CardStatus = CardStatus.ACTIVE
    token_limit: int | None = None
    token_limit_window: TokenLimitWindow | None = None


class CardUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=CARD_NAME_MIN, max_length=CARD_NAME_MAX)
    inference: list[CardInferenceInput] | None = Field(default=None, min_length=1)
    status: CardStatus | None = None
    token_limit: int | None = None
    token_limit_window: TokenLimitWindow | None = None


class CardCreateResponse(BaseModel):
    card: Card
    api_key: str


router = APIRouter(prefix="/cards", tags=["cards"])


@router.get("")
# list all cards in a workspace, optionally filtered by provider
async def list_cards(
    workspace_id: uuid.UUID,
    auth: Auth,
    db: Session,
    provider_id: uuid.UUID | None = None,
) -> list[CardWithUsage]:
    require_access(auth, str(workspace_id), "view-card")
    return await card_service.list_for_workspace(db, workspace_id, provider_id)


@router.post("", status_code=status.HTTP_201_CREATED)
# create a new card in a workspace; returns the card and a one-time api_key
async def create_card(
    payload: CardCreate, auth: Auth, db: Session, workspace_id: uuid.UUID
) -> CardCreateResponse:
    require_access(auth, str(workspace_id), "create-card")

    card, api_key = await card_service.create(
        db,
        workspace_id,
        owner_id=payload.owner_id,
        name=payload.name,
        inference=[
            CardInference(provider_id=entry.provider_id, model_id=entry.model_id)
            for entry in payload.inference
        ],
        status=payload.status,
        token_limit=payload.token_limit,
        token_limit_window=payload.token_limit_window,
    )
    return CardCreateResponse(card=card, api_key=api_key)


@router.get("/{card_id}")
# get a single card by id
async def read_card(card_id: uuid.UUID, auth: Auth, db: Session) -> CardWithUsage:
    card = await card_service.get_card_with_usage(db, card_id)
    require_access(auth, str(card.workspace_id), "view-card")
    return card


@router.patch("/{card_id}")
# update a card (name, model pin, quotas, status)
async def update_card(card_id: uuid.UUID, payload: CardUpdate, auth: Auth, db: Session) -> Card:
    card = await card_service.get_card_by_id(db, card_id)
    require_access(auth, str(card.workspace_id), "edit-card")
    changes = payload.model_dump(exclude_unset=True)
    if "inference" in changes:
        changes["inference"] = [
            CardInference(provider_id=entry.provider_id, model_id=entry.model_id)
            for entry in payload.inference or []
        ]
    return await card_service.update(db, card, changes)


@router.delete("/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
# delete a card
async def delete_card(card_id: uuid.UUID, auth: Auth, db: Session) -> None:
    card = await card_service.get_card_by_id(db, card_id)
    require_access(auth, str(card.workspace_id), "delete-card")
    await card_service.delete(db, card)
