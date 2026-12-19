import uuid
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel

from app.core.cache import get_cache
from app.core.crypto import cipher
from utils.helpers import utcnow
from app.core.schema import UserProvider, Model
from app.providers.providers import PROVIDERS, get_provider
from app.repositories.base import user_provider_repository
from app.services.errors import InvalidProvider


class ProviderCatalogueEntry(BaseModel):
    """rigid shape for public provider catalogue - not a DB table"""
    key: str
    label: str
    base_url: str
    home_url: str
    default_model: str | None = None
    models_url: str | None = None


class ProviderCatalogueResponse(BaseModel):
    provider_data: ProviderCatalogueEntry
    models_count: dict[str, int]  # {"total": int, "free": int}


class ProviderService:
    async def list_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> list[UserProvider]:
        return await user_provider_repository.list(db, workspace_id=workspace_id)

    async def get(self, db: AsyncSession, provider_id: uuid.UUID) -> UserProvider | None:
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
    ) -> UserProvider:
        if get_provider(provider_key) is None:
            raise InvalidProvider(f"unsupported provider {provider_key}")
        provider = await user_provider_repository.create(
            db,
            UserProvider(
                workspace_id=workspace_id,
                owner_id=owner_id,
                provider_key=provider_key,
                name=name,
                encrypted_key=cipher().encrypt(api_key),
            ),
        )
        await get_cache().invalidate_provider(str(provider.provider_id))
        return provider

    async def update(self, db: AsyncSession, provider: UserProvider, changes: dict) -> UserProvider:
        update_data = {**changes, "updated_at": utcnow()}
        if "api_key" in update_data:
            api_key = update_data.pop("api_key")
            if api_key is not None:
                update_data["encrypted_key"] = cipher().encrypt(api_key)
        updated = await user_provider_repository.update(db, provider, update_data)
        await get_cache().invalidate_provider(str(updated.provider_id))
        return updated

    async def delete(self, db: AsyncSession, provider_id: uuid.UUID) -> None:
        await user_provider_repository.delete(db, provider_id=provider_id)
        await get_cache().invalidate_provider(str(provider_id))

    async def disconnect(self, db: AsyncSession, provider: UserProvider) -> UserProvider:
        update_data = {"encrypted_key": None, "updated_at": utcnow()}
        updated = await user_provider_repository.update(db, provider, update_data)
        await get_cache().invalidate_provider(str(updated.provider_id))
        return updated

    async def invalidate_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        providers = await user_provider_repository.list(db, workspace_id=workspace_id)
        for provider in providers:
            await get_cache().invalidate_provider(str(provider.provider_id))

    async def catalogue(self, db: AsyncSession) -> list[ProviderCatalogueResponse]:
        """returns [ProviderCatalogueResponse]"""
        provider_keys = [info.key for info in PROVIDERS.values()]
        
        total_stmt = select(
            Model.provider_key, 
            func.count(Model.model_id)
        ).where(
            Model.provider_key.in_(provider_keys),
            Model.is_deprecated.is_(False)
        ).group_by(Model.provider_key)
        
        free_stmt = select(
            Model.provider_key, 
            func.count(Model.model_id)
        ).where(
            Model.provider_key.in_(provider_keys),
            Model.is_deprecated.is_(False),
            Model.input_per_1m == 0,
            Model.output_per_1m == 0
        ).group_by(Model.provider_key)
        
        total_rows = {row.provider_key: row[1] for row in (await db.execute(total_stmt)).all()}
        free_rows = {row.provider_key: row[1] for row in (await db.execute(free_stmt)).all()}
        
        return [
            ProviderCatalogueResponse(
                provider_data=ProviderCatalogueEntry(
                    key=info.key,
                    label=info.label,
                    base_url=info.base_url,
                    home_url=info.home_url,
                    default_model=info.default_model,
                    models_url=info.models_url,
                ),
                models_count={
                    "total": total_rows.get(info.key, 0),
                    "free": free_rows.get(info.key, 0),
                }
            )
            for info in PROVIDERS.values()
        ]

provider_service = ProviderService()
