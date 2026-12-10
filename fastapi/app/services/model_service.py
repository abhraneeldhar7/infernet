"""the model index. one row per model each connected provider account offers."""
import uuid
from datetime import datetime, timezone

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entities import Model
from app.models.tables import TABLES
from app.repositories.entities import ModelRepository

model_repository = ModelRepository()


class ModelService:
    async def list_for_provider(self, db: AsyncSession, user_provider_id: uuid.UUID) -> list[dict]:
        return await model_repository.list(db, user_provider_id=user_provider_id)

    async def list_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> list[dict]:
        """models of every provider account in this workspace"""
        table = TABLES["models"]
        providers = TABLES["user_providers"]
        statement = (
            select(table)
            .join(providers, providers.c.provider_id == table.c.user_provider_id)
            .where(providers.c.workspace_id == workspace_id)
        )
        result = await db.execute(statement)
        return [dict(row) for row in result.mappings().all()]

    async def model_exists(self, db: AsyncSession, user_provider_id: uuid.UUID, model_id: str) -> bool:
        row = await model_repository.get(db, model_id=model_id, user_provider_id=user_provider_id)
        return row is not None

    async def replace_for_provider(
        self,
        db: AsyncSession,
        user_provider_id: uuid.UUID,
        provider_key: str,
        model_ids: list[str],
    ) -> int:
        """the scraped list becomes the truth for this account"""
        table = TABLES["models"]
        await db.execute(delete(table).where(table.c.user_provider_id == user_provider_id))

        now = datetime.now(timezone.utc)
        unique_ids = sorted({model_id for model_id in model_ids if model_id})
        for model_id in unique_ids:
            entity = Model(
                model_id=model_id,
                provider_key=provider_key,
                user_provider_id=user_provider_id,
                created_at=now,
            )
            await model_repository.create(db, entity.model_dump())
        return len(unique_ids)

    async def delete_for_provider(self, db: AsyncSession, user_provider_id: uuid.UUID) -> None:
        await model_repository.delete(db, user_provider_id=user_provider_id)


model_service = ModelService()
