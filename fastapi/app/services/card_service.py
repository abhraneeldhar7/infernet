import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import get_cache
from app.core.crypto import card_keys
from app.core.schema import Card, CardStatus, Model, TokenLimitWindow, User, UserProvider
from app.repositories.base import card_repository
from app.services.errors import NotFound
from utils.helpers import utcnow


class CardWithNames(Card):
    owner_name: str
    provider_name: str
    model_name: str | None = None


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
    ) -> CardWithNames:
        return CardWithNames(
            **card.model_dump(),
            owner_name=owner_name,
            provider_name=provider_name,
            model_name=model_name,
        )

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
        return [
            self._with_names(card, owner_name, provider_name, model_name)
            for card, owner_name, provider_name, model_name in rows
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

    async def get_card_with_names(self, db: AsyncSession, card_id: uuid.UUID) -> CardWithNames:
        statement = self._with_names_statement().where(Card.card_id == card_id)
        row = (await db.execute(statement)).first()
        if row is None:
            raise NotFound("card not found")

        card, owner_name, provider_name, model_name = row
        return self._with_names(card, owner_name, provider_name, model_name)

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
