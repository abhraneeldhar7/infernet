import uuid
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel

from app.core.cache import get_cache
from app.core.crypto import cipher
from utils.helpers import utcnow
from app.core.schema import UserProvider, Model
from app.providers.openai_compatible import OpenAICompatibleAdapter, ProviderError
from app.providers.providers import PROVIDERS, get_provider
from app.repositories.base import user_provider_repository
from app.services.errors import InvalidProvider


class ProviderCatalogueEntry(BaseModel):
    """rigid shape for public provider catalogue - not a DB table"""
    key: str
    label: str
    base_url: str
    home_url: str


class ProviderCatalogueResponse(BaseModel):
    provider_data: ProviderCatalogueEntry
    models_count: dict[str, int]  # {"total": int, "free": int}


class ProviderService:
    async def list_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> list[UserProvider]:
        return await user_provider_repository.list(db, workspace_id=workspace_id)

    async def get(self, db: AsyncSession, provider_id: uuid.UUID) -> UserProvider | None:
        return await user_provider_repository.get(db, provider_id=provider_id)

    async def create(self, db: AsyncSession, workspace_id: uuid.UUID, owner_id: str, payload: UserProvider) -> UserProvider:
        if get_provider(payload.provider_key) is None:
            raise InvalidProvider(f"unsupported provider {payload.provider_key}")
        return await user_provider_repository.create(
            db,
            UserProvider(
                workspace_id=workspace_id,
                owner_id=owner_id,
                provider_key=payload.provider_key,
                name=payload.name,
                encrypted_key=cipher().encrypt(payload.encrypted_key),
            ),
        )

    async def update(self, db: AsyncSession, provider: UserProvider, changes: dict) -> UserProvider:
        update_data = {**changes, "updated_at": utcnow()}
        if "encrypted_key" in update_data:
            update_data["encrypted_key"] = cipher().encrypt(update_data["encrypted_key"])
        return user_provider_repository.update(provider, update_data)

    async def delete(self, db: AsyncSession, provider_id: uuid.UUID) -> None:
        await user_provider_repository.delete(db, provider_id=provider_id)

    async def catalogue(self, db: AsyncSession) -> list[ProviderCatalogueResponse]:
        """returns [ProviderCatalogueResponse] - cached"""
        cached = await get_cache().get_providers_catalog()
        if cached is not None:
            return cached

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
        
        result = [
            ProviderCatalogueResponse(
                provider_data=ProviderCatalogueEntry(
                    key=info.key,
                    label=info.label,
                    base_url=info.base_url,
                    home_url=info.home_url,
                ),
                models_count={
                    "total": total_rows.get(info.key, 0),
                    "free": free_rows.get(info.key, 0),
                }
            )
            for info in PROVIDERS.values()
        ]
        
        await get_cache().set_providers_catalog(result)
        return result

    async def connect(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        owner_id: str,
        provider_key: str,
        api_key: str,
        name: str | None = None,
    ) -> UserProvider:
        provider = get_provider(provider_key)
        if provider is None:
            raise InvalidProvider(f"unsupported provider {provider_key}")

        adapter = OpenAICompatibleAdapter(provider.base_url)
        try:
            await adapter.chat(
                api_key,
                {
                    "model": provider.default_model,
                    "messages": [{"role": "user", "content": "hello this is a test message"}],
                    "max_tokens": 1,
                },
            )
        except ProviderError as exc:
            raise InvalidProvider(f"invalid api key for {provider.label}: {exc.message}")
        except Exception as exc:
            raise InvalidProvider(f"could not reach {provider.label}: {exc}")

        return await self.create(
            db,
            workspace_id,
            owner_id,
            UserProvider(
                workspace_id=workspace_id,
                owner_id=owner_id,
                provider_key=provider_key,
                name=name,
                encrypted_key=cipher().encrypt(api_key),
            ),
        )

    async def disconnect(self, db: AsyncSession, provider_id: uuid.UUID) -> UserProvider | None:
        provider = await user_provider_repository.get(db, provider_id=provider_id)
        if provider is None:
            return None
        user_provider_repository.update(provider, {"encrypted_key": None})
        await db.commit()
        return provider


provider_service = ProviderService()
