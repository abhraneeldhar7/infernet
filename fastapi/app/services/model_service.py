"""the model index. one row per model each connected provider account offers."""
import uuid
from datetime import datetime, timezone

from sqlalchemy import delete, insert, select
from sqlalchemy.ext.asyncio import AsyncSession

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
        records: list[dict],
    ) -> int:
        """the provider list becomes the truth for this account, in one insert.

        a model is keyed by (model_id, user_provider_id) and nothing references
        a models row by foreign key, so delete then bulk insert is safe and
        keeps a delisted model from lingering.
        """
        table = TABLES["models"]
        await db.execute(delete(table).where(table.c.user_provider_id == user_provider_id))

        now = datetime.now(timezone.utc)
        unique: dict[str, dict] = {}
        for record in records:
            model_id = record.get("model_id")
            if model_id:
                unique.setdefault(model_id, record)
        if not unique:
            return 0

        rows = [
            {
                "model_id": model_id,
                "provider_key": provider_key,
                "user_provider_id": user_provider_id,
                "display_name": record.get("display_name"),
                "context_window": record.get("context_window"),
                "max_output_tokens": record.get("max_output_tokens"),
                "output_modalities": record.get("output_modalities") or "text",
                "supports_streaming": bool(record.get("supports_streaming", True)),
                "supports_tools": bool(record.get("supports_tools", False)),
                "is_deprecated": bool(record.get("is_deprecated", False)),
                "indexed_at": now,
                "created_at": now,
            }
            for model_id, record in sorted(unique.items())
        ]
        await db.execute(insert(table).values(rows))
        return len(rows)

    async def delete_for_provider(self, db: AsyncSession, user_provider_id: uuid.UUID) -> None:
        await model_repository.delete(db, user_provider_id=user_provider_id)


model_service = ModelService()
