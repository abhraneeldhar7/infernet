import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.schema import Model, UserProvider


class ModelService:
    async def list_for_provider(self, db: AsyncSession, provider_key: str) -> list[Model]:
        return await _models(db, Model.provider_key == provider_key)

    async def list_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> list[Model]:
        """catalogue models of every provider this workspace holds a key for"""
        provider_keys = select(UserProvider.provider_key).where(UserProvider.workspace_id == workspace_id)
        return await _models(db, Model.provider_key.in_(provider_keys))

    async def get(self, db: AsyncSession, provider_key: str, model_id: str) -> Model | None:
        return await db.get(Model, (provider_key, model_id))


async def _models(db: AsyncSession, condition) -> list[Model]:
    statement = select(Model).where(condition).order_by(Model.provider_key, Model.model_id)
    return list((await db.execute(statement)).scalars().all())


model_service = ModelService()
