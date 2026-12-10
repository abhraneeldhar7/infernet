"""connected provider accounts, one row per key the user adds"""
import uuid
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.secrets import cipher
from app.models.entities import UserProvider
from app.providers.registry import REGISTRY, UnknownProvider, get_provider
from app.repositories.entities import UserProviderRepository
from app.services.errors import InvalidProvider, NotFound

provider_repository = UserProviderRepository()


def _validate_provider(provider_key: str) -> None:
    try:
        get_provider(provider_key)
    except UnknownProvider:
        raise InvalidProvider(f"unsupported provider {provider_key}") from None


class ProviderService:
    async def list_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> list[dict]:
        return await provider_repository.list(db, workspace_id=workspace_id)

    async def get_owned(self, db: AsyncSession, workspace_id: uuid.UUID, provider_id: uuid.UUID) -> dict | None:
        row = await provider_repository.get(db, provider_id=provider_id)
        if row is None or row["workspace_id"] != workspace_id:
            return None
        return row

    async def require_owned(self, db: AsyncSession, workspace_id: uuid.UUID, provider_id: uuid.UUID) -> dict:
        row = await self.get_owned(db, workspace_id, provider_id)
        if row is None:
            raise NotFound("provider not found")
        return row

    async def create(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        provider_key: str,
        api_key: str,
        name: str | None,
    ) -> dict:
        """several rows per provider_key are allowed: two claude keys are two rows"""
        _validate_provider(provider_key)
        entity = UserProvider(
            workspace_id=workspace_id,
            provider_key=provider_key,
            name=name,
            encrypted_key=cipher().encrypt(api_key),
        )
        return await provider_repository.create(db, entity.model_dump())

    async def update(
        self,
        db: AsyncSession,
        provider_id: uuid.UUID,
        name: str | None = None,
        api_key: str | None = None,
    ) -> dict:
        changes: dict = {"updated_at": datetime.now(timezone.utc)}
        if name is not None:
            changes["name"] = name
        if api_key:
            changes["encrypted_key"] = cipher().encrypt(api_key)
        row = await provider_repository.update(db, changes, provider_id=provider_id)
        if row is None:
            raise NotFound("provider not found")
        return row

    async def delete(self, db: AsyncSession, provider_id: uuid.UUID) -> None:
        await provider_repository.delete(db, provider_id=provider_id)

    async def delete_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        await provider_repository.delete(db, workspace_id=workspace_id)

    async def reveal_key(self, provider: dict) -> str:
        """decryption happens here, the database only ever stored ciphertext"""
        return cipher().decrypt(provider["encrypted_key"])

    def available(self) -> list[dict]:
        return [
            {"key": item.key, "label": item.label, "base_url": item.base_url, "docs": item.docs, "note": item.note}
            for item in REGISTRY.values()
        ]


provider_service = ProviderService()
