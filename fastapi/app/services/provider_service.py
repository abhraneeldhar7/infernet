import uuid
from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.secrets import cipher
from app.utils.helpers import utcnow
from app.entities import UserProvider
from app.providers.providers import PROVIDERS, get_provider
from app.repositories.base import user_provider_repository
from app.services.errors import InvalidProvider, NotFound


class ProviderService:
    async def list_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> list[UserProvider]:
        return await user_provider_repository.list(db, workspace_id=workspace_id)

    async def get(self, db: AsyncSession, provider_id: uuid.UUID) -> UserProvider | None:
        return await user_provider_repository.get(db, provider_id=provider_id)

    async def require_owned(self, db: AsyncSession, provider_id: uuid.UUID) -> UserProvider:
        provider = await self.get(db, provider_id)
        if provider is None:
            raise NotFound("provider not found")
        return provider

    async def create(self, db: AsyncSession, workspace_id: uuid.UUID, payload: UserProvider) -> UserProvider:
        if get_provider(payload.provider_key) is None:
            raise InvalidProvider(f"unsupported provider {payload.provider_key}")
        return await user_provider_repository.create(
            db,
            UserProvider(
                workspace_id=workspace_id,
                provider_key=payload.provider_key,
                name=payload.name,
                encrypted_key=cipher().encrypt(payload.encrypted_key),
            ),
        )

    async def update(self, db: AsyncSession, provider: UserProvider, payload: UserProvider) -> UserProvider:
        return user_provider_repository.update(
            provider,
            {
                "name": payload.name,
                "encrypted_key": cipher().encrypt(payload.encrypted_key),
                "updated_at": utcnow(),
            },
        )

    async def delete(self, db: AsyncSession, provider_id: uuid.UUID) -> None:
        await user_provider_repository.delete(db, provider_id=provider_id)

    def catalogue(self) -> list[dict]:
        return [
            {"key": info.key, "label": info.label, "base_url": info.base_url, "docs": info.docs, "note": info.note}
            for info in PROVIDERS.values()
        ]


provider_service = ProviderService()
