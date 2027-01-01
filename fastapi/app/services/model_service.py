import uuid

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession
from utils.helpers import chunks, utcnow

from app.core import entity
from app.core.cache import get_cache
from app.core.schema import ModelTable
from app.core.static_data import static_data
from app.repositories.base import model_repository


class ModelService:
    async def list_all(self, db: AsyncSession) -> list[entity.Model]:
        cached = static_data.get_models_all()
        if cached is not None:
            return cached
        statement = select(ModelTable).order_by(ModelTable.provider_key, ModelTable.model_key)
        models = list((await db.execute(statement)).scalars().all())
        static_data.set_models_all(models)
        groups: dict[str, list[entity.Model]] = {}
        for model in models:
            groups.setdefault(model.provider_key, []).append(model)
        static_data.set_models_by_provider(groups)
        return models

    async def list_for_provider(self, db: AsyncSession, provider_key: str) -> list[entity.Model]:
        cached = static_data.get_models_for_provider(provider_key)
        if cached is not None:
            return cached
        statement = (
            select(ModelTable)
            .where(ModelTable.provider_key == provider_key)
            .order_by(ModelTable.model_key)
        )
        models = list((await db.execute(statement)).scalars().all())
        static_data.set_models_for_provider(provider_key, models)
        return models

    async def get(self, db: AsyncSession, model_id: uuid.UUID) -> entity.Model | None:
        cached = await get_cache().get_model(str(model_id))
        if cached is not None:
            return cached
        model = await model_repository.get(db, model_id=model_id)
        if model is not None:
            await get_cache().set_model(model)
        return model

    async def upsert_models(self, db: AsyncSession, provider_key: str, records: list[dict]) -> int:
        """one write per provider, repeated runs overwrite instead of skipping"""
        unique: dict[str, dict] = {}
        for record in records:
            unique.setdefault(record["model_key"], record)
        if not unique:
            return 0

        existing = {
            row.model_key: row.model_id
            for row in (
                await db.execute(
                    select(ModelTable.model_key, ModelTable.model_id).where(
                        ModelTable.provider_key == provider_key
                    )
                )
            ).all()
        }
        now = utcnow()
        rows = [
            {
                "model_id": existing.get(model_key) or uuid.uuid4(),
                "provider_key": provider_key,
                "model_key": model_key,
                "display_name": record.get("display_name") or model_key,
                "model_type": record["model_type"],
                "context_window": record.get("context_window"),
                "max_output_tokens": record.get("max_output_tokens"),
                "output_modalities": record["output_modalities"],
                "input_modalities": record["input_modalities"],
                "supports_streaming": record["supports_streaming"],
                "supports_tools": record["supports_tools"],
                "is_deprecated": record["is_deprecated"],
                **{name: 0 for name in entity.MODEL_PRICE_FIELDS},
                "indexed_at": now,
                "created_at": now,
            }
            for model_key, record in unique.items()
        ]
        for chunk in chunks(rows):
            statement = pg_insert(ModelTable.__table__).values(chunk)
            statement = statement.on_conflict_do_update(
                index_elements=[ModelTable.__table__.c.provider_key, ModelTable.__table__.c.model_key],
                set_={
                    "display_name": statement.excluded.display_name,
                    "model_type": statement.excluded.model_type,
                    "context_window": statement.excluded.context_window,
                    "max_output_tokens": statement.excluded.max_output_tokens,
                    "output_modalities": statement.excluded.output_modalities,
                    "input_modalities": statement.excluded.input_modalities,
                    "supports_streaming": statement.excluded.supports_streaming,
                    "supports_tools": statement.excluded.supports_tools,
                    "is_deprecated": statement.excluded.is_deprecated,
                    "indexed_at": statement.excluded.indexed_at,
                },
            )
            await db.execute(statement)
        await get_cache().invalidate_models(str(row["model_id"]) for row in rows)
        return len(rows)


model_service = ModelService()
