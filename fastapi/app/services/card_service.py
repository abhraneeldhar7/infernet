import uuid
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.secrets import card_keys
from utils.helpers import utcnow
from app.core.schema import Card, CardStatus, UserProvider
from app.repositories.base import card_repository
from app.services.errors import AppError, InvalidProvider, NotFound
from app.services.model_service import model_service
from app.services.pricing_service import pricing_service


class CardService:
    async def list_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> list[Card]:
        return await card_repository.list(db, workspace_id=workspace_id)

    async def get(self, db: AsyncSession, card_id: uuid.UUID) -> Card:
        card = await card_repository.get(db, card_id=card_id)
        if card is None:
            raise NotFound("card not found")
        return card

    async def find_active_card(self, db: AsyncSession, key_hash: str) -> Card | None:
        card = await card_repository.get(db, key_hash=key_hash)
        if card is None or card.status != CardStatus.ACTIVE:
            return None
        return card

    async def create(
        self, db: AsyncSession, workspace_id: uuid.UUID, payload: Card, provider: UserProvider
    ) -> tuple[Card, str]:
        if payload.model_id and await model_service.get(db, provider.provider_key, payload.model_id) is None:
            raise InvalidProvider(f"model {payload.model_id} is not available on {provider.provider_key}")

        api_key = card_keys().generate()
        card = await card_repository.create(
            db,
            Card(
                workspace_id=workspace_id,
                owner_id=payload.owner_id,
                provider_id=payload.provider_id,
                name=payload.name,
                model_id=payload.model_id,
                key_hash=card_keys().hash(api_key),
                **await self._quotas(db, payload, provider),
            ),
        )
        return card, api_key

    async def update(self, db: AsyncSession, card: Card, payload: Card, provider: UserProvider) -> Card:
        return card_repository.update(
            card,
            {
                "name": payload.name,
                "model_id": payload.model_id,
                "status": payload.status,
                **await self._quotas(db, payload, provider),
                "updated_at": utcnow(),
            },
        )

    async def _quotas(self, db: AsyncSession, payload: Card, provider: UserProvider) -> dict[str, int | None]:
        if not payload.token_limit:
            return {"token_limit": None, "token_limit_window": None}

        budget = getattr(payload, "budget_usd", None)
        if budget:
            if not payload.model_id:
                raise AppError("a usd budget needs a model on the card")
            price = await pricing_service.resolve_price(db, payload.model_id, provider.provider_key)
            if price is None:
                raise AppError(f"model {payload.model_id} has no price")
            return {
                "token_limit": await pricing_service.tokens_for_budget(price, budget),
                "token_limit_window": payload.token_limit_window,
            }

        return {
            "token_limit": payload.token_limit,
            "token_limit_window": payload.token_limit_window,
        }

    async def delete(self, db: AsyncSession, card_id: uuid.UUID) -> None:
        await card_repository.delete(db, card_id=card_id)


card_service = CardService()
