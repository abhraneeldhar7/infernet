import uuid
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.secrets import card_keys
from app.entities import Card, CardStatus
from app.repositories.entities import card_repository, model_repository, user_provider_repository
from app.services.errors import AppError, InvalidProvider, NotFound
from app.services.pricing_service import pricing_service


class CardService:
    async def list_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> list[Card]:
        return await card_repository.list(db, workspace_id=workspace_id)

    async def get_owned(self, db: AsyncSession, workspace_id: uuid.UUID, card_id: uuid.UUID) -> Card:
        card = await card_repository.get(db, card_id=card_id)
        if card is None or card.workspace_id != workspace_id:
            raise NotFound("card not found")
        return card

    async def find_active_card(self, db: AsyncSession, key_hash: str) -> Card | None:
        card = await card_repository.get(db, key_hash=key_hash)
        if card is None or card.status != CardStatus.ACTIVE:
            return None
        return card

    async def create(self, db: AsyncSession, workspace_id: uuid.UUID, payload: Card) -> tuple[Card, str]:
        if payload.model_id and await model_repository.get(
            db, model_id=payload.model_id, user_provider_id=payload.provider_id
        ) is None:
            raise InvalidProvider(f"model {payload.model_id} is not available on this provider")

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
                **await self._quotas(db, payload),
                max_output_tokens=payload.max_output_tokens,
                soft_threshold_pct=payload.soft_threshold_pct,
            ),
        )
        return card, api_key

    async def update(self, db: AsyncSession, card: Card, payload: Card) -> Card:
        return card_repository.update(
            card,
            {
                "name": payload.name,
                "model_id": payload.model_id,
                "status": payload.status,
                "max_output_tokens": payload.max_output_tokens,
                "soft_threshold_pct": payload.soft_threshold_pct,
                **await self._quotas(db, payload),
                "updated_at": datetime.now(timezone.utc),
            },
        )

    async def _quotas(self, db: AsyncSession, payload: Card) -> dict[str, int | None]:
        if not payload.token_quota_daily and not payload.token_quota_monthly:
            return {"token_quota_daily": None, "token_quota_monthly": None}

        budget = getattr(payload, "budget_usd", None)
        if budget:
            if not payload.model_id:
                raise AppError("a usd budget needs a model on the card")
            provider = await user_provider_repository.get(db, provider_id=payload.provider_id)
            price = await pricing_service.resolve_price(
                db, payload.model_id, provider.provider_key if provider else None
            )
            if price is None:
                raise AppError(f"model {payload.model_id} has no price")
            return {
                "token_quota_daily": pricing_service.tokens_for_budget(price, budget),
                "token_quota_monthly": pricing_service.tokens_for_budget(price, budget),
            }

        return {"token_quota_daily": payload.token_quota_daily, "token_quota_monthly": payload.token_quota_monthly}

    async def delete(self, db: AsyncSession, card_id: uuid.UUID) -> None:
        await card_repository.delete(db, card_id=card_id)


card_service = CardService()
