"""card lifecycle. a card is one provider account plus one model plus a virtual key.

the key itself is shown once at creation and never stored. only its keyed hash
is persisted, so a database leak without env reveals nothing usable.
"""
import uuid
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.secrets import card_keys
from app.models.entities import Card, CardStatus
from app.repositories.entities import CardRepository, ModelRepository
from app.services.errors import InvalidProvider, NotFound

card_repository = CardRepository()
model_repository = ModelRepository()


class CardService:
    async def list_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> list[dict]:
        return await card_repository.list(db, workspace_id=workspace_id)

    async def get_owned(self, db: AsyncSession, workspace_id: uuid.UUID, card_id: uuid.UUID) -> dict:
        row = await card_repository.get(db, card_id=card_id)
        if row is None or row["workspace_id"] != workspace_id:
            raise NotFound("card not found")
        return row

    async def find_active_card(self, db: AsyncSession, key_hash: str) -> dict | None:
        """gateway lookup. the hash is unique, so this is one indexed read."""
        rows = await card_repository.list(db, key_hash=key_hash)
        if not rows:
            return None
        card = rows[0]
        if card["status"] != CardStatus.ACTIVE:
            return None
        return card

    async def create(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        owner_id: uuid.UUID,
        name: str,
        provider_id: uuid.UUID,
        model_id: str | None = None,
        token_quota_daily: int | None = None,
        token_quota_monthly: int | None = None,
        max_output_tokens: int | None = None,
        soft_threshold_pct: int = 80,
    ) -> tuple[dict, str]:
        """returns the stored card and the one time plaintext key.

        the model is optional. when it is pinned it must exist on this account.
        """
        if model_id:
            model_row = await model_repository.get(db, model_id=model_id, user_provider_id=provider_id)
            if model_row is None:
                raise InvalidProvider(f"model {model_id} is not available on this provider")

        raw_key = card_keys().generate()
        entity = Card(
            workspace_id=workspace_id,
            owner_id=owner_id,
            name=name,
            provider_id=provider_id,
            model_id=model_id,
            key_hash=card_keys().hash(raw_key),
            token_quota_daily=token_quota_daily,
            token_quota_monthly=token_quota_monthly,
            max_output_tokens=max_output_tokens,
            soft_threshold_pct=soft_threshold_pct,
        )
        stored = await card_repository.create(db, entity.model_dump())
        return stored, raw_key

    async def set_limits(
        self,
        db: AsyncSession,
        card_id: uuid.UUID,
        changes: dict,
    ) -> dict:
        """change quotas, model pin or per request cap.

        a None value means "leave alone" for the caller, so only the keys that
        were actually supplied reach here.
        """
        payload = {name: value for name, value in changes.items() if value is not None}
        payload["updated_at"] = datetime.now(timezone.utc)
        row = await card_repository.update(db, payload, card_id=card_id)
        if row is None:
            raise NotFound("card not found")
        return row

    async def set_status(self, db: AsyncSession, card_id: uuid.UUID, status: CardStatus) -> dict:
        row = await card_repository.update(
            db,
            {"status": status, "updated_at": datetime.now(timezone.utc)},
            card_id=card_id,
        )
        if row is None:
            raise NotFound("card not found")
        return row

    async def rename(self, db: AsyncSession, card_id: uuid.UUID, name: str) -> dict:
        row = await card_repository.update(
            db,
            {"name": name, "updated_at": datetime.now(timezone.utc)},
            card_id=card_id,
        )
        if row is None:
            raise NotFound("card not found")
        return row

    async def delete(self, db: AsyncSession, card_id: uuid.UUID) -> None:
        await card_repository.delete(db, card_id=card_id)

    async def delete_for_provider(self, db: AsyncSession, provider_id: uuid.UUID) -> None:
        await card_repository.delete(db, provider_id=provider_id)

    async def delete_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        await card_repository.delete(db, workspace_id=workspace_id)


card_service = CardService()
