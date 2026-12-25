import uuid

from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from utils.helpers import utcnow

from app.core import entity
from app.core.cache import get_cache
from app.core.crypto import cipher
from app.providers.providers import PROVIDERS, Provider, get_provider
from app.repositories.base import user_provider_repository, user_repository
from app.services.errors import InvalidProvider
from app.services.model_service import model_service
from app.services.system_log_service import log_action


class ProviderCatalogueResponse(BaseModel):
    provider_data: Provider
    models_count: dict[str, int]  # {"total": int, "free": int}


class UserProviderResponse(entity.UserProvider):
    encrypted_key: None = None
    owner: entity.User


class ProviderService:
    async def _details_for_providers(
        self, db: AsyncSession, providers: list[entity.UserProvider]
    ) -> list[UserProviderResponse]:
        if not providers:
            return []
        owners = {
            owner.user_id: owner
            for owner in await user_repository.list_in(
                db, "user_id", {provider.owner_id for provider in providers}
            )
        }
        return [
            UserProviderResponse(
                **provider.model_dump(exclude={"encrypted_key"}),
                encrypted_key=None,
                owner=owners[provider.owner_id],
            )
            for provider in providers
        ]

    async def list_for_workspace(
        self, db: AsyncSession, workspace_id: uuid.UUID
    ) -> list[UserProviderResponse]:
        providers = await user_provider_repository.list(db, workspace_id=workspace_id)
        return await self._details_for_providers(db, providers)

    async def get_details(
        self, db: AsyncSession, provider: entity.UserProvider
    ) -> UserProviderResponse:
        return (await self._details_for_providers(db, [provider]))[0]

    async def get(self, db: AsyncSession, provider_id: uuid.UUID) -> entity.UserProvider | None:
        cached = await get_cache().get_provider_by_id(str(provider_id))
        if cached is not None:
            return cached
        provider = await user_provider_repository.get(db, provider_id=provider_id)
        if provider is not None:
            await get_cache().set_provider(provider)
        return provider

    async def create(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        owner_id: str,
        provider_key: str,
        name: str,
        api_key: str,
        actor_id: str | None = None,
    ) -> UserProviderResponse:
        if get_provider(provider_key) is None:
            raise InvalidProvider(f"unsupported provider {provider_key}")
        now = utcnow()
        provider = await user_provider_repository.create(
            db,
            entity.UserProvider(
                workspace_id=workspace_id,
                owner_id=owner_id,
                provider_key=provider_key,
                name=name,
                encrypted_key=cipher().encrypt(api_key),
                created_at=now,
                updated_at=now,
            ),
        )
        log_action(
            workspace_id,
            actor_id,
            entity.SystemLogEntity.PROVIDER,
            provider.provider_id,
            "created",
        )
        return await self.get_details(db, provider)

    async def update(
        self, db: AsyncSession, provider: entity.UserProvider, changes: dict, actor_id: str | None = None
    ) -> UserProviderResponse:
        update_data = {**changes, "updated_at": utcnow()}
        if "api_key" in update_data:
            api_key = update_data.pop("api_key")
            if api_key is not None:
                update_data["encrypted_key"] = cipher().encrypt(api_key)
            else:
                update_data["encrypted_key"] = None
        updated = await user_provider_repository.update(db, provider, update_data)
        await get_cache().invalidate_provider(str(updated.provider_id))
        log_action(
            updated.workspace_id,
            actor_id,
            entity.SystemLogEntity.PROVIDER,
            updated.provider_id,
            "updated",
        )
        return await self.get_details(db, updated)

    async def delete(
        self, db: AsyncSession, provider_id: uuid.UUID, actor_id: str | None = None
    ) -> None:
        provider = await user_provider_repository.get(db, provider_id=provider_id)
        await user_provider_repository.delete(db, provider_id=provider_id)
        await get_cache().invalidate_provider(str(provider_id))
        if provider is not None:
            log_action(
                provider.workspace_id,
                actor_id,
                entity.SystemLogEntity.PROVIDER,
                provider_id,
                "deleted",
            )

    async def disconnect(
        self, db: AsyncSession, provider: entity.UserProvider, actor_id: str | None = None
    ) -> UserProviderResponse:
        updated = await self.update(db, provider, {"encrypted_key": None}, actor_id=actor_id)
        log_action(
            updated.workspace_id,
            actor_id,
            entity.SystemLogEntity.PROVIDER,
            updated.provider_id,
            "disconnected",
        )
        return updated

    async def invalidate_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        providers = await user_provider_repository.list(db, workspace_id=workspace_id)
        for provider in providers:
            await get_cache().invalidate_provider(str(provider.provider_id))

    async def delete_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        await self.invalidate_for_workspace(db, workspace_id)
        await user_provider_repository.delete(db, workspace_id=workspace_id)

    async def catalogue(self, db: AsyncSession) -> list[ProviderCatalogueResponse]:
        provider_keys = [info.key for info in PROVIDERS.values()]
        total_rows, free_rows = await model_service.catalogue_counts(db, provider_keys)
        return [
            ProviderCatalogueResponse(
                provider_data=info,
                models_count={
                    "total": total_rows.get(info.key, 0),
                    "free": free_rows.get(info.key, 0),
                }
            )
            for info in PROVIDERS.values()
        ]

provider_service = ProviderService()
