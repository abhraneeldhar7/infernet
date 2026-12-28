import uuid
from datetime import datetime

from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from utils.helpers import utcnow

from app.core import entity
from app.core.cache import get_cache
from app.core.crypto import card_keys
from app.core.schema import UsageLogTable
from app.repositories.base import card_repository
from app.services.errors import AppError, NotFound
from app.services.model_service import model_service
from app.services.provider_service import provider_service
from app.services.system_log_service import log_action
from app.services.user_service import user_service


class CardResponse(entity.Card):
    key_hash: str | None = None
    owner: entity.User | None = None
    used_tokens: int | None = None
    model_name: str | None = None


def _window_start(window: entity.TokenLimitWindow | None, now: datetime) -> datetime | None:
    if window == entity.TokenLimitWindow.DAY:
        return now.replace(hour=0, minute=0, second=0, microsecond=0)
    if window == entity.TokenLimitWindow.MONTH:
        return now.replace(day=1, hour=0, minute=0, microsecond=0)
    return None


class CardService:
    async def _used_tokens_for_cards(
        self,
        db: AsyncSession,
        cards: list[entity.Card],
    ) -> dict[uuid.UUID, int]:
        limited = [card for card in cards if card.token_limit is not None]
        if not limited:
            return {}

        now = utcnow()
        ranges = []
        for card in limited:
            start = _window_start(card.token_limit_window, now)
            conditions = [UsageLogTable.card_id == card.card_id, UsageLogTable.created_at <= now]
            if start is not None:
                conditions.append(UsageLogTable.created_at >= start)
            ranges.append(and_(*conditions))

        rows = (
            await db.execute(
                select(
                    UsageLogTable.card_id,
                    func.coalesce(func.sum(UsageLogTable.total_tokens), 0),
                )
                .where(or_(*ranges))
                .group_by(UsageLogTable.card_id)
            )
        ).all()
        used = {card.card_id: 0 for card in limited}
        used.update({card_id: int(total) for card_id, total in rows})
        return used

    async def _details_for_cards(
        self,
        db: AsyncSession,
        cards: list[entity.Card],
        *,
        include_owner: bool = True,
    ) -> list[CardResponse]:
        if not cards:
            return []

        used_tokens = await self._used_tokens_for_cards(db, cards)
        owners: dict[str, entity.User] = {}
        if include_owner:
            for owner_id in {card.owner_id for card in cards}:
                owner = await user_service.get(db, owner_id)
                if owner is not None:
                    owners[owner_id] = owner
        model_names: dict[uuid.UUID, str] = {}
        for card in cards:
            if card.mode != entity.InferenceMode.FIXED or not card.fixed_model_id:
                continue
            if card.fixed_model_id in model_names:
                continue
            model = await model_service.get(db, card.fixed_model_id)
            if model is not None:
                model_names[card.fixed_model_id] = model.display_name

        return [
            CardResponse(
                **card.model_dump(exclude={"key_hash"}),
                key_hash=None,
                owner=owners.get(card.owner_id) if include_owner else None,
                used_tokens=used_tokens.get(card.card_id),
                model_name=model_names.get(card.fixed_model_id)
                if card.mode == entity.InferenceMode.FIXED and card.fixed_model_id
                else None,
            )
            for card in cards
        ]

    async def list_for_workspace(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        provider_id: uuid.UUID | None = None,
    ) -> list[CardResponse]:
        cards = await card_repository.list(db, workspace_id=workspace_id)
        if provider_id is not None:
            cards = [card for card in cards if provider_id in card.allowed_provider_ids]
        return await self._details_for_cards(db, cards, include_owner=False)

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

    async def get_card_with_details(self, db: AsyncSession, card_id: uuid.UUID) -> CardResponse:
        card = await self.get_by_id(db, card_id)
        return (await self._details_for_cards(db, [card]))[0]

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

    async def create(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        *,
        owner_id: str,
        name: str,
        mode: entity.InferenceMode,
        allowed_provider_ids: list[uuid.UUID],
        fixed_model_id: uuid.UUID | None,
        status: entity.CardStatus,
        token_limit: int | None = None,
        token_limit_window: entity.TokenLimitWindow | None = None,
        actor_id: str | None = None,
    ) -> tuple[CardResponse, str]:
        allowed_provider_ids = await self._validated_provider_ids(
            db, workspace_id, allowed_provider_ids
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
                fixed_model_id=fixed_model_id,
                status=status,
                key_hash=card_keys().hash(api_key),
                token_limit=token_limit,
                token_limit_window=token_limit_window,
                created_at=now,
                updated_at=now,
            ),
        )
        details = await self._details_for_cards(db, [card])
        log_action(
            workspace_id,
            actor_id,
            entity.SystemLogEntity.CARD,
            card.card_id,
            "created",
        )
        return details[0], api_key

    async def invalidate_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        cards = await card_repository.list(db, workspace_id=workspace_id)
        for card in cards:
            await get_cache().invalidate_card(str(card.card_id), card.key_hash)

    async def invalidate_for_owner(self, db: AsyncSession, owner_id: str) -> None:
        cards = await card_repository.list(db, owner_id=owner_id)
        for card in cards:
            await get_cache().invalidate_card(str(card.card_id), card.key_hash)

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
        if "allowed_provider_ids" in update_data:
            update_data["allowed_provider_ids"] = await self._validated_provider_ids(
                db, card.workspace_id, update_data["allowed_provider_ids"]
            )
        updated = await card_repository.update(db, card, {**update_data, "updated_at": utcnow()})
        await get_cache().invalidate_card(str(updated.card_id), old_hash)
        log_action(
            updated.workspace_id,
            actor_id,
            entity.SystemLogEntity.CARD,
            updated.card_id,
            action,
        )
        return (await self._details_for_cards(db, [updated]))[0]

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
        await get_cache().invalidate_card(str(card.card_id), card.key_hash)
        log_action(
            card.workspace_id,
            actor_id,
            entity.SystemLogEntity.CARD,
            card.card_id,
            "deleted",
        )


card_service = CardService()
