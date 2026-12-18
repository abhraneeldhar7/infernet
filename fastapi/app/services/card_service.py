import uuid
from datetime import datetime

from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import get_cache
from app.core.crypto import card_keys
from app.core.schema import Card, CardStatus, Model, TokenLimitWindow, UsageLog, User, UserProvider
from app.repositories.base import card_repository
from app.services.errors import NotFound
from utils.helpers import utcnow


class CardWithNames(Card):
    owner_name: str
    provider_name: str
    model_name: str | None = None
    used_tokens: int | None = None


def _window_start(window: TokenLimitWindow | None, now: datetime) -> datetime | None:
    if window == TokenLimitWindow.DAY:
        return now.replace(hour=0, minute=0, second=0, microsecond=0)
    if window == TokenLimitWindow.MONTH:
        return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return None


class CardService:
    def _with_names_statement(self):
        return (
            select(
                Card,
                User.name.label("owner_name"),
                UserProvider.name.label("provider_name"),
                Model.display_name.label("model_name"),
            )
            .join(User, User.user_id == Card.owner_id)
            .join(UserProvider, UserProvider.provider_id == Card.provider_id)
            .outerjoin(
                Model,
                (Model.provider_key == UserProvider.provider_key) & (Model.model_id == Card.model_id),
            )
        )

    def _with_names(
        self,
        card: Card,
        owner_name: str,
        provider_name: str,
        model_name: str | None,
        used_tokens: int | None = None,
    ) -> CardWithNames:
        return CardWithNames(
            **card.model_dump(),
            owner_name=owner_name,
            provider_name=provider_name,
            model_name=model_name,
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
    ) -> list[CardWithNames]:
        statement = self._with_names_statement().where(Card.workspace_id == workspace_id)
        if provider_id is not None:
            statement = statement.where(Card.provider_id == provider_id)
        rows = (await db.execute(statement)).all()
        cards = [
            self._with_names(card, owner_name, provider_name, model_name)
            for card, owner_name, provider_name, model_name in rows
        ]
        used_tokens = await self._used_tokens_for_cards(db, cards)
        for card in cards:
            card.used_tokens = used_tokens.get(card.card_id)
        return cards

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

    async def get_card_with_names(self, db: AsyncSession, card_id: uuid.UUID) -> CardWithNames:
        statement = self._with_names_statement().where(Card.card_id == card_id)
        row = (await db.execute(statement)).first()
        if row is None:
            raise NotFound("card not found")

        card, owner_name, provider_name, model_name = row
        used_tokens = await self._used_tokens_for_card(db, card)
        return self._with_names(card, owner_name, provider_name, model_name, used_tokens)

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
        provider: UserProvider,
        *,
        owner_id: str,
        name: str,
        status: CardStatus,
        model_id: str | None = None,
        token_limit: int | None = None,
        token_limit_window: TokenLimitWindow | None = None,
    ) -> tuple[Card, str]:
        api_key = card_keys().generate()
        card = await card_repository.create(
            db,
            Card(
                workspace_id=workspace_id,
                owner_id=owner_id,
                provider_id=provider.provider_id,
                name=name,
                model_id=model_id,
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
