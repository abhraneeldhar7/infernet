import uuid
from datetime import datetime, timezone

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.entities import Model, UserProvider
from app.repositories.entities import model_repository


class ModelService:
    async def list_for_provider(self, db: AsyncSession, user_provider_id: uuid.UUID) -> list[Model]:
        return await model_repository.list(db, order_by="model_id", user_provider_id=user_provider_id)

    async def list_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> list[Model]:
        statement = (
            select(Model)
            .join(UserProvider, UserProvider.provider_id == Model.user_provider_id)
            .where(UserProvider.workspace_id == workspace_id)
            .order_by(Model.provider_key, Model.model_id)
        )
        return list((await db.execute(statement)).scalars().all())

    async def replace_for_provider(
        self,
        db: AsyncSession,
        user_provider_id: uuid.UUID,
        provider_key: str,
        records: list[dict],
    ) -> int:
        await db.execute(delete(Model).where(Model.user_provider_id == user_provider_id))

        unique: dict[str, dict] = {}
        for record in records:
            if record.get("model_id"):
                unique.setdefault(record["model_id"], record)
        if not unique:
            return 0

        db.add_all(
            [
                Model(
                    model_id=model_id,
                    user_provider_id=user_provider_id,
                    provider_key=provider_key,
                    display_name=record.get("display_name"),
                    context_window=record.get("context_window"),
                    max_output_tokens=record.get("max_output_tokens"),
                    output_modalities=record.get("output_modalities") or "text",
                    supports_streaming=bool(record.get("supports_streaming", True)),
                    supports_tools=bool(record.get("supports_tools", False)),
                    is_deprecated=bool(record.get("is_deprecated", False)),
                    indexed_at=datetime.now(timezone.utc),
                )
                for model_id, record in sorted(unique.items())
            ]
        )
        await db.flush()
        return len(unique)

    async def delete_for_provider(self, db: AsyncSession, user_provider_id: uuid.UUID) -> None:
        await model_repository.delete(db, user_provider_id=user_provider_id)


model_service = ModelService()
