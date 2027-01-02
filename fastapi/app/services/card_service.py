import uuid

from sqlalchemy.ext.asyncio import AsyncSession
from utils.helpers import utcnow

from app.core import entity
from app.core.cache import get_cache
from app.core.crypto import card_keys
from app.repositories.base import card_repository
from app.core.errors import AppError, NotFound
from app.services.model_service import model_service
from app.services.provider_service import provider_service
from app.services.system_log_service import log_action


class CardResponse(entity.Card):
    key_hash: str | None = None


def hide_card_key(cards: list[entity.Card]) -> list[CardResponse]:
    return [
        CardResponse(**card.model_dump(exclude={"key_hash"}), key_hash=None)
        for card in cards
    ]


class CardService:
    async def list_for_workspace(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        provider_id: uuid.UUID | None = None,
    ) -> list[CardResponse]:
        cache = get_cache()
        cached = await cache.get_cards_for_workspace(str(workspace_id))
        if cached is not None:
            rows = cached
        else:
            rows = await card_repository.list(db, workspace_id=workspace_id)
            await cache.set_cards_for_workspace(str(workspace_id), rows)
        cards = hide_card_key(rows)
        if provider_id is not None:
            cards = [card for card in cards if provider_id in card.allowed_provider_ids]
        return cards

    async def get_by_id(self, db: AsyncSession, card_id: uuid.UUID) -> entity.Card:
        cache = get_cache()
        cached = await cache.get_card_by_id(str(card_id))
        if cached is not None:
            return cached
        card = await card_repository.get(db, card_id=card_id)
        if card is None:
            raise NotFound("card not found")
        await cache.set_card(card)
        return card

    async def get_card_by_key(self, db: AsyncSession, key_hash: str) -> entity.Card | None:
        card = await get_cache().get_card_by_key_hash(key_hash)
        if card is None:
            card = await card_repository.get(db, key_hash=key_hash)
            if card is not None:
                await get_cache().set_card(card)
        if card is None or card.status != entity.CardStatus.ACTIVE:
            return None
        return card

    async def _validated_provider_ids(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        provider_ids: list[uuid.UUID],
    ) -> list[uuid.UUID]:
        unique_ids = list(dict.fromkeys(provider_ids))
        for provider_id in unique_ids:
            provider = await provider_service.get(db, provider_id)
            if provider is None or provider.workspace_id != workspace_id:
                raise AppError("provider does not belong to this workspace")
        return unique_ids

    async def _validated_model_ids(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        provider_ids: list[uuid.UUID],
        model_ids: list[uuid.UUID],
    ) -> list[uuid.UUID]:
        unique_ids = list(dict.fromkeys(model_ids))
        if not unique_ids:
            return []
        provider_keys: set[str] = set()
        for provider_id in provider_ids:
            provider = await provider_service.get(db, provider_id)
            if (
                provider is not None
                and provider.workspace_id == workspace_id
                and provider.status == entity.ProviderStatus.ENABLED
            ):
                provider_keys.add(provider.provider_key)
        for model_id in unique_ids:
            model = await model_service.get(db, model_id)
            if model is None or model.provider_key not in provider_keys:
                raise AppError("model does not belong to an enabled allowed provider")
        return unique_ids

    def _validate_token_limit(
        self, token_limit: int | None, token_limit_window: entity.TokenLimitWindow | None
    ) -> None:
        if token_limit is None and token_limit_window is None:
            return
        if token_limit is None or token_limit_window is None:
            raise AppError("token_limit and token_limit_window must be set together")
        if token_limit <= 0:
            raise AppError("token_limit must be positive")

    async def create(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        *,
        owner_id: str,
        name: str,
        mode: entity.InferenceMode,
        allowed_provider_ids: list[uuid.UUID],
        fixed_model_ids: list[uuid.UUID],
        status: entity.CardStatus,
        token_limit: int | None = None,
        token_limit_window: entity.TokenLimitWindow | None = None,
        actor_id: str | None = None,
    ) -> tuple[CardResponse, str]:
        self._validate_token_limit(token_limit, token_limit_window)
        allowed_provider_ids = await self._validated_provider_ids(
            db, workspace_id, allowed_provider_ids
        )
        fixed_model_ids = await self._validated_model_ids(
            db, workspace_id, allowed_provider_ids, fixed_model_ids
        )
        api_key = card_keys().generate()
        now = utcnow()
        card = await card_repository.create(
            db,
            entity.Card(
                workspace_id=workspace_id,
                owner_id=owner_id,
                name=name,
                mode=mode,
                allowed_provider_ids=allowed_provider_ids,
                fixed_model_ids=fixed_model_ids,
                status=status,
                key_hash=card_keys().hash(api_key),
                token_limit=token_limit,
                token_limit_window=token_limit_window,
                created_at=now,
                updated_at=now,
            ),
        )
        await get_cache().invalidate_cards_for_workspace(str(workspace_id))
        log_action(
            workspace_id,
            actor_id,
            entity.SystemLogEntity.CARD,
            card.card_id,
            "created",
        )
        return hide_card_key([card])[0], api_key

    async def invalidate_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        cards = await card_repository.list(db, workspace_id=workspace_id)
        for card in cards:
            await get_cache().invalidate_card(str(card.card_id), card.key_hash)
        await get_cache().invalidate_cards_for_workspace(str(workspace_id))

    async def invalidate_for_owner(self, db: AsyncSession, owner_id: str) -> None:
        cards = await card_repository.list(db, owner_id=owner_id)
        workspace_ids = set()
        for card in cards:
            await get_cache().invalidate_card(str(card.card_id), card.key_hash)
            workspace_ids.add(str(card.workspace_id))
        for workspace_id in workspace_ids:
            await get_cache().invalidate_cards_for_workspace(workspace_id)

    async def delete_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        await self.invalidate_for_workspace(db, workspace_id)
        await card_repository.delete(db, workspace_id=workspace_id)

    async def update(
        self,
        db: AsyncSession,
        card: entity.Card,
        changes: dict,
        actor_id: str | None = None,
        action: str = "updated",
    ) -> CardResponse:
        old_hash = card.key_hash
        update_data = {
            key: value
            for key, value in changes.items()
            if key not in {"card_id", "workspace_id", "created_at"}
        }
        if "token_limit" in update_data or "token_limit_window" in update_data:
            self._validate_token_limit(
                update_data.get("token_limit", card.token_limit),
                update_data.get("token_limit_window", card.token_limit_window),
            )
        if "allowed_provider_ids" in update_data:
            update_data["allowed_provider_ids"] = await self._validated_provider_ids(
                db, card.workspace_id, update_data["allowed_provider_ids"]
            )
        if "fixed_model_ids" in update_data or "allowed_provider_ids" in update_data:
            update_data["fixed_model_ids"] = await self._validated_model_ids(
                db,
                card.workspace_id,
                update_data.get("allowed_provider_ids", card.allowed_provider_ids),
                update_data.get("fixed_model_ids", card.fixed_model_ids),
            )
        updated = await card_repository.update(db, card, {**update_data, "updated_at": utcnow()})
        cache = get_cache()
        await cache.invalidate_card(str(updated.card_id), old_hash)
        await cache.invalidate_cards_for_workspace(str(updated.workspace_id))
        log_action(
            updated.workspace_id,
            actor_id,
            entity.SystemLogEntity.CARD,
            updated.card_id,
            action,
        )
        return hide_card_key([updated])[0]

    async def reset_key(
        self, db: AsyncSession, card: entity.Card, actor_id: str | None = None
    ) -> tuple[CardResponse, str]:
        api_key = card_keys().generate()
        updated = await self.update(
            db,
            card,
            {"key_hash": card_keys().hash(api_key)},
            actor_id=actor_id,
            action="key reset",
        )
        return updated, api_key

    async def delete(self, db: AsyncSession, card: entity.Card, actor_id: str | None = None) -> None:
        await card_repository.delete(db, card_id=card.card_id)
        cache = get_cache()
        await cache.invalidate_card(str(card.card_id), card.key_hash)
        await cache.invalidate_cards_for_workspace(str(card.workspace_id))
        log_action(
            card.workspace_id,
            actor_id,
            entity.SystemLogEntity.CARD,
            card.card_id,
            "deleted",
        )


card_service = CardService()
