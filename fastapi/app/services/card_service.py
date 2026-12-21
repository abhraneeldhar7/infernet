import uuid
from datetime import datetime

from pydantic import BaseModel
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import get_cache
from app.core.crypto import card_keys
from app.core.schema import Card, CardInference, CardStatus, TokenLimitWindow, UsageLog
from app.repositories.base import card_repository
from app.services.errors import NotFound
from utils.helpers import utcnow


class CardWithUsage(BaseModel):
    card_id: uuid.UUID
    workspace_id: uuid.UUID
    owner_id: str
    name: str
    inference: list[CardInference]
    status: CardStatus
    key_hash: str
    token_limit: int | None = None
    token_limit_window: TokenLimitWindow | None = None
    created_at: datetime
    updated_at: datetime
    used_tokens: int | None = None


def _window_start(window: TokenLimitWindow | None, now: datetime) -> datetime | None:
    if window == TokenLimitWindow.DAY:
        return now.replace(hour=0, minute=0, second=0, microsecond=0)
    if window == TokenLimitWindow.MONTH:
        return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return None


class CardService:
    def _with_usage(self, card: Card, used_tokens: int | None = None) -> CardWithUsage:
        return CardWithUsage(
            card_id=card.card_id,
            workspace_id=card.workspace_id,
            owner_id=card.owner_id,
            name=card.name,
            inference=card.inference,
            status=card.status,
            key_hash=card.key_hash,
            token_limit=card.token_limit,
            token_limit_window=card.token_limit_window,
            created_at=card.created_at,
            updated_at=card.updated_at,
            used_tokens=used_tokens,
        )

    async def _used_tokens_for_cards(
        self,
        db: AsyncSession,
        cards: list[Card],
    ) -> dict[uuid.UUID, int]:
        limited = [card for card in cards if card.token_limit is not None]
        if not limited:
            return {}

        now = utcnow()
        day_start = _window_start(TokenLimitWindow.DAY, now)
        month_start = _window_start(TokenLimitWindow.MONTH, now)
        statement = (
            select(
                UsageLog.card_id,
                func.coalesce(func.sum(UsageLog.total_tokens), 0).label("lifetime"),
                func.coalesce(
                    func.sum(case((UsageLog.created_at >= day_start, UsageLog.total_tokens), else_=0)),
                    0,
                ).label("day"),
                func.coalesce(
                    func.sum(case((UsageLog.created_at >= month_start, UsageLog.total_tokens), else_=0)),
                    0,
                ).label("month"),
            )
            .where(UsageLog.card_id.in_([card.card_id for card in limited]))
            .group_by(UsageLog.card_id)
        )
        rows = (await db.execute(statement)).all()
        sums = {
            card_id: (lifetime, day, month)
            for card_id, lifetime, day, month in rows
        }
        used: dict[uuid.UUID, int] = {}
        for card in limited:
            lifetime, day, month = sums.get(card.card_id, (0, 0, 0))
            if card.token_limit_window == TokenLimitWindow.DAY:
                used[card.card_id] = int(day)
            elif card.token_limit_window == TokenLimitWindow.MONTH:
                used[card.card_id] = int(month)
            else:
                used[card.card_id] = int(lifetime)
        return used

    async def _used_tokens_for_card(self, db: AsyncSession, card: Card) -> int | None:
        if card.token_limit is None:
            return None
        since = _window_start(card.token_limit_window, utcnow())
        statement = select(func.coalesce(func.sum(UsageLog.total_tokens), 0)).where(
            UsageLog.card_id == card.card_id
        )
        if since is not None:
            statement = statement.where(UsageLog.created_at >= since)
        value = (await db.execute(statement)).scalar_one()
        return int(value or 0)

    async def list_for_workspace(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        provider_id: uuid.UUID | None = None,
    ) -> list[CardWithUsage]:
        statement = select(Card).where(Card.workspace_id == workspace_id)
        cards = list((await db.execute(statement)).scalars().all())
        if provider_id is not None:
            cards = [
                card
                for card in cards
                if any(entry.provider_id == provider_id for entry in card.inference)
            ]
        used_tokens = await self._used_tokens_for_cards(db, cards)
        return [
            self._with_usage(card, used_tokens.get(card.card_id))
            for card in cards
        ]

    async def get_card_by_id(self, db: AsyncSession, card_id: uuid.UUID) -> Card:
        cache = get_cache()
        cached = await cache.get_card_by_id(str(card_id))
        if cached is not None:
            return cached
        card = await card_repository.get(db, card_id=card_id)
        if card is None:
            raise NotFound("card not found")
        await cache.set_card(card)
        return card

    async def get_card_with_usage(self, db: AsyncSession, card_id: uuid.UUID) -> CardWithUsage:
        card = await self.get_card_by_id(db, card_id)
        used_tokens = await self._used_tokens_for_card(db, card)
        return self._with_usage(card, used_tokens)

    async def get_card_by_key(self, db: AsyncSession, key_hash: str) -> Card | None:
        card = await get_cache().get_card_by_key_hash(key_hash)
        if card is None:
            card = await card_repository.get(db, key_hash=key_hash)
            if card is not None:
                await get_cache().set_card(card)
        if card is None or card.status != CardStatus.ACTIVE:
            return None
        return card

    async def create(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        *,
        owner_id: str,
        name: str,
        inference: list[CardInference],
        status: CardStatus,
        token_limit: int | None = None,
        token_limit_window: TokenLimitWindow | None = None,
    ) -> tuple[Card, str]:
        api_key = card_keys().generate()
        card = await card_repository.create(
            db,
            Card(
                workspace_id=workspace_id,
                owner_id=owner_id,
                name=name,
                inference=inference,
                status=status,
                key_hash=card_keys().hash(api_key),
                token_limit=token_limit,
                token_limit_window=token_limit_window,
            ),
        )
        return card, api_key

    async def invalidate_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        cards = await card_repository.list(db, workspace_id=workspace_id)
        for card in cards:
            await get_cache().invalidate_card(str(card.card_id), card.key_hash)

    async def invalidate_for_owner(self, db: AsyncSession, owner_id: str) -> None:
        cards = await card_repository.list(db, owner_id=owner_id)
        for card in cards:
            await get_cache().invalidate_card(str(card.card_id), card.key_hash)

    async def update(self, db: AsyncSession, card: Card, changes: dict) -> Card:
        updated = await card_repository.update(db, card, {**changes, "updated_at": utcnow()})
        await get_cache().invalidate_card(str(updated.card_id), updated.key_hash)
        return updated

    async def delete(self, db: AsyncSession, card: Card) -> None:
        await card_repository.delete(db, card_id=card.card_id)
        await get_cache().invalidate_card(str(card.card_id), card.key_hash)


card_service = CardService()
