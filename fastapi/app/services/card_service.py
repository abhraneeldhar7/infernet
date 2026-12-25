import uuid
from datetime import datetime

from sqlalchemy import case, func, select, tuple_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import Field
from utils.helpers import utcnow

from app.core import entity
from app.core.cache import get_cache
from app.core.crypto import card_keys
from app.core.schema import ModelTable, UsageLogTable
from app.repositories.base import (
    card_repository,
    user_provider_repository,
    user_repository,
)
from app.services.errors import NotFound
from app.services.system_log_service import log_action


class CardInferenceDetails(entity.CardInference):
    provider_name: str
    provider_key: str
    model_name: str | None = None


class CardDetails(entity.Card):
    key_hash: str | None = None
    inference: list[CardInferenceDetails] = Field(default_factory=list)
    owner: entity.User
    used_tokens: int | None = None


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
        day_start = _window_start(entity.TokenLimitWindow.DAY, now)
        month_start = _window_start(entity.TokenLimitWindow.MONTH, now)
        statement = (
            select(
                UsageLogTable.card_id,
                func.coalesce(func.sum(UsageLogTable.total_tokens), 0).label("lifetime"),
                func.coalesce(
                    func.sum(
                        case(
                            (UsageLogTable.created_at >= day_start, UsageLogTable.total_tokens),
                            else_=0,
                        )
                    ),
                    0,
                ).label("day"),
                func.coalesce(
                    func.sum(
                        case(
                            (UsageLogTable.created_at >= month_start, UsageLogTable.total_tokens),
                            else_=0,
                        )
                    ),
                    0,
                ).label("month"),
            )
            .where(UsageLogTable.card_id.in_([card.card_id for card in limited]))
            .group_by(UsageLogTable.card_id)
        )
        rows = (await db.execute(statement)).all()
        sums = {card_id: (lifetime, day, month) for card_id, lifetime, day, month in rows}
        used: dict[uuid.UUID, int] = {}
        for card in limited:
            lifetime, day, month = sums.get(card.card_id, (0, 0, 0))
            if card.token_limit_window == entity.TokenLimitWindow.DAY:
                used[card.card_id] = int(day)
            elif card.token_limit_window == entity.TokenLimitWindow.MONTH:
                used[card.card_id] = int(month)
            else:
                used[card.card_id] = int(lifetime)
        return used

    async def _details_for_cards(
        self,
        db: AsyncSession,
        cards: list[entity.Card],
        used_tokens: dict[uuid.UUID, int] | None = None,
    ) -> list[CardDetails]:
        if not cards:
            return []

        owner_ids = {card.owner_id for card in cards}
        provider_ids = {
            entry.provider_id for card in cards for entry in card.inference
        }

        owners = {
            owner.user_id: owner
            for owner in await user_repository.list_in(db, "user_id", owner_ids)
        }
        providers = {
            provider.provider_id: provider
            for provider in await user_provider_repository.list_in(
                db, "provider_id", provider_ids
            )
        }

        model_pairs = {
            (providers[entry.provider_id].provider_key, entry.model_id)
            for card in cards
            for entry in card.inference
            if entry.provider_id in providers
        }
        models: dict[tuple[str, str], entity.Model] = {}
        if model_pairs:
            rows = (
                await db.execute(
                    select(ModelTable).where(
                        tuple_(ModelTable.provider_key, ModelTable.model_id).in_(
                            list(model_pairs)
                        )
                    )
                )
            ).scalars()
            models = {(row.provider_key, row.model_id): row for row in rows}

        details: list[CardDetails] = []
        for card in cards:
            owner = owners[card.owner_id]
            inference: list[CardInferenceDetails] = []
            for entry in card.inference:
                provider = providers.get(entry.provider_id)
                model = (
                    models.get((provider.provider_key, entry.model_id))
                    if provider is not None
                    else None
                )
                inference.append(
                    CardInferenceDetails(
                        provider_id=entry.provider_id,
                        model_id=entry.model_id,
                        provider_name=provider.name if provider is not None else "",
                        provider_key=provider.provider_key if provider is not None else "",
                        model_name=model.display_name if model is not None else None,
                    )
                )
            details.append(
                CardDetails(
                    **card.model_dump(exclude={"inference", "key_hash"}),
                    key_hash=None,
                    inference=inference,
                    owner=owner,
                    used_tokens=(used_tokens or {}).get(card.card_id),
                )
            )
        return details

    async def list_for_workspace(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        provider_id: uuid.UUID | None = None,
    ) -> list[CardDetails]:
        cards = await card_repository.list(db, workspace_id=workspace_id)
        if provider_id is not None:
            cards = [
                card
                for card in cards
                if any(entry.provider_id == provider_id for entry in card.inference)
            ]
        used_tokens = await self._used_tokens_for_cards(db, cards)
        return await self._details_for_cards(db, cards, used_tokens)

    async def find_card_by_id(self, db: AsyncSession, card_id: uuid.UUID) -> entity.Card | None:
        cache = get_cache()
        cached = await cache.get_card_by_id(str(card_id))
        if cached is not None:
            return cached
        card = await card_repository.get(db, card_id=card_id)
        if card is not None:
            await cache.set_card(card)
        return card

    async def get_card_by_id(self, db: AsyncSession, card_id: uuid.UUID) -> entity.Card:
        card = await self.find_card_by_id(db, card_id)
        if card is None:
            raise NotFound("card not found")
        return card

    async def get_card_with_usage(self, db: AsyncSession, card_id: uuid.UUID) -> CardDetails:
        card = await self.get_card_by_id(db, card_id)
        used_tokens = await self._used_tokens_for_cards(db, [card])
        return (await self._details_for_cards(db, [card], used_tokens))[0]

    async def get_card_by_key(self, db: AsyncSession, key_hash: str) -> entity.Card | None:
        card = await get_cache().get_card_by_key_hash(key_hash)
        if card is None:
            card = await card_repository.get(db, key_hash=key_hash)
            if card is not None:
                await get_cache().set_card(card)
        if card is None or card.status != entity.CardStatus.ACTIVE:
            return None
        return card

    async def create(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        *,
        owner_id: str,
        name: str,
        inference: list[entity.CardInference],
        status: entity.CardStatus,
        token_limit: int | None = None,
        token_limit_window: entity.TokenLimitWindow | None = None,
        actor_id: str | None = None,
    ) -> tuple[CardDetails, str]:
        api_key = card_keys().generate()
        now = utcnow()
        card = await card_repository.create(
            db,
            entity.Card(
                workspace_id=workspace_id,
                owner_id=owner_id,
                name=name,
                inference=inference,
                status=status,
                key_hash=card_keys().hash(api_key),
                token_limit=token_limit,
                token_limit_window=token_limit_window,
                created_at=now,
                updated_at=now,
            ),
        )
        used_tokens = None if token_limit is None else 0
        details = await self._details_for_cards(
            db, [card], {card.card_id: used_tokens} if used_tokens is not None else {}
        )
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
        self, db: AsyncSession, card: entity.Card, changes: dict, actor_id: str | None = None
    ) -> CardDetails:
        updated = await card_repository.update(db, card, {**changes, "updated_at": utcnow()})
        await get_cache().invalidate_card(str(updated.card_id), updated.key_hash)
        used_tokens = await self._used_tokens_for_cards(db, [updated])
        log_action(
            updated.workspace_id,
            actor_id,
            entity.SystemLogEntity.CARD,
            updated.card_id,
            "updated",
        )
        return (
            await self._details_for_cards(
                db, [updated], {updated.card_id: used_tokens} if used_tokens is not None else {}
            )
        )[0]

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
