import uuid

from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from utils.helpers import utcnow

from app.core import entity
from app.core.cache import get_cache
from app.core.crypto import cipher
from app.core.static_data import static_data
from app.providers.providers import PROVIDERS, Provider, get_provider
from app.repositories.base import user_provider_repository
from app.core.errors import InvalidProvider
from app.services.model_service import model_service
from app.services.system_log_service import log_action


class ProviderCatalogueResponse(BaseModel):
    provider_data: Provider
    models_count: dict[str, int]  # {"total": int, "free": int}


class UserProviderResponse(entity.UserProvider):
    encrypted_key: None = None


def hide_provider_key(providers: list[entity.UserProvider]) -> list[UserProviderResponse]:
    return [
        UserProviderResponse(**provider.model_dump(exclude={"encrypted_key"}), encrypted_key=None)
        for provider in providers
    ]


class ProviderService:
    async def list_for_workspace(
        self, db: AsyncSession, workspace_id: uuid.UUID
    ) -> list[entity.UserProvider]:
        cache = get_cache()
        cached = await cache.get_providers_for_workspace(str(workspace_id))
        if cached is not None:
            return cached
        providers = await user_provider_repository.list(db, workspace_id=workspace_id)
        await cache.set_providers_for_workspace(str(workspace_id), providers)
        return providers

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
    ) -> entity.UserProvider:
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
        await get_cache().invalidate_providers_for_workspace(str(workspace_id))
        log_action(
            workspace_id,
            actor_id,
            entity.SystemLogEntity.PROVIDER,
            provider.provider_id,
            "created",
        )
        return provider

    async def update(
        self, db: AsyncSession, provider: entity.UserProvider, changes: dict, actor_id: str | None = None
    ) -> entity.UserProvider:
        update_data = {**changes, "updated_at": utcnow()}
        if "api_key" in update_data:
            api_key = update_data.pop("api_key")
            if api_key is not None:
                update_data["encrypted_key"] = cipher().encrypt(api_key)
            else:
                update_data["encrypted_key"] = None
        updated = await user_provider_repository.update(db, provider, update_data)
        cache = get_cache()
        await cache.invalidate_provider(str(updated.provider_id))
        await cache.invalidate_providers_for_workspace(str(updated.workspace_id))
        log_action(
            updated.workspace_id,
            actor_id,
            entity.SystemLogEntity.PROVIDER,
            updated.provider_id,
            "updated",
        )
        return updated

    async def delete(
        self, db: AsyncSession, provider_id: uuid.UUID, actor_id: str | None = None
    ) -> None:
        provider = await user_provider_repository.get(db, provider_id=provider_id)
        await user_provider_repository.delete(db, provider_id=provider_id)
        cache = get_cache()
        await cache.invalidate_provider(str(provider_id))
        if provider is not None:
            await cache.invalidate_providers_for_workspace(str(provider.workspace_id))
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
    ) -> entity.UserProvider:
        updated = await self.update(db, provider, {"encrypted_key": None}, actor_id=actor_id)
        log_action(
            updated.workspace_id,
            actor_id,
            entity.SystemLogEntity.PROVIDER,
            updated.provider_id,
            "disconnected",
        )
        return updated

    async def invalidate_for_owner(self, db: AsyncSession, owner_id: str) -> None:
        providers = await user_provider_repository.list(db, owner_id=owner_id)
        workspace_ids = set()
        for provider in providers:
            await get_cache().invalidate_provider(str(provider.provider_id))
            workspace_ids.add(str(provider.workspace_id))
        for workspace_id in workspace_ids:
            await get_cache().invalidate_providers_for_workspace(workspace_id)

    async def invalidate_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        providers = await user_provider_repository.list(db, workspace_id=workspace_id)
        for provider in providers:
            await get_cache().invalidate_provider(str(provider.provider_id))
        await get_cache().invalidate_providers_for_workspace(str(workspace_id))

    async def delete_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        await self.invalidate_for_workspace(db, workspace_id)
        await user_provider_repository.delete(db, workspace_id=workspace_id)

    async def catalogue(self, db: AsyncSession) -> list[ProviderCatalogueResponse]:
        cached = static_data.get_provider_catalog()
        if cached is not None:
            return cached
        models = await model_service.list_all(db)
        catalog: list[ProviderCatalogueResponse] = []
        for info in PROVIDERS.values():
            items = [
                model
                for model in models
                if model.provider_key == info.key and not model.is_deprecated
            ]
            free = [
                model
                for model in items
                if model.input_per_1m == 0 and model.output_per_1m == 0
            ]
            catalog.append(
                ProviderCatalogueResponse(
                    provider_data=info,
                    models_count={"total": len(items), "free": len(free)},
                )
            )
        static_data.set_provider_catalog(catalog)
        return catalog


provider_service = ProviderService()
