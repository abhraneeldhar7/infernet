from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import get_cache
from app.core.schema import Model
from utils.helpers import chunks, utcnow


class ModelService:
    async def list_all(self, db: AsyncSession) -> list[Model]:
        statement = select(Model).order_by(Model.provider_key, Model.model_id)
        return list((await db.execute(statement)).scalars().all())

    async def list_for_provider(self, db: AsyncSession, provider_key: str) -> list[Model]:
        statement = (
            select(Model)
            .where(Model.provider_key == provider_key)
            .order_by(Model.provider_key, Model.model_id)
        )
        return list((await db.execute(statement)).scalars().all())

    async def get(self, db: AsyncSession, provider_key: str, model_id: str) -> Model | None:
        cached = await get_cache().get_model(provider_key, model_id)
        if cached is not None:
            return cached
        model = await db.get(Model, (provider_key, model_id))
        if model is not None:
            await get_cache().set_model(provider_key, model_id, model)
        return model

    async def upsert_models(self, db: AsyncSession, provider_key: str, records: list[dict]) -> int:
        """one write per provider, repeated runs overwrite instead of skipping"""
        unique: dict[str, dict] = {}
        for record in records:
            unique.setdefault(record["model_id"], record)
        if not unique:
            return 0

        now = utcnow()
        rows = [
            {
                "provider_key": provider_key,
                "model_id": model_id,
                "display_name": record.get("display_name") or model_id,
                "model_type": record["model_type"],
                "context_window": record.get("context_window"),
                "max_output_tokens": record.get("max_output_tokens"),
                "output_modalities": record["output_modalities"],
                "input_modalities": record["input_modalities"],
                "supports_streaming": record["supports_streaming"],
                "supports_tools": record["supports_tools"],
                "is_deprecated": record["is_deprecated"],
                "input_per_1m": 0,
                "output_per_1m": 0,
                "cached_input_per_1m": 0,
                "cache_write_per_1m": 0,
                "reasoning_per_1m": 0,
                "audio_input_token_per_1m": 0,
                "audio_output_token_per_1m": 0,
                "image_input_token_per_1m": 0,
                "image_output_token_per_1m": 0,
                "image_per_unit": 0,
                "audio_per_second": 0,
                "video_per_second": 0,
                "per_request": 0,
                "indexed_at": now,
                "created_at": now,
            }
            for model_id, record in unique.items()
        ]
        for chunk in chunks(rows):
            statement = pg_insert(Model.__table__).values(chunk)
            statement = statement.on_conflict_do_update(
                index_elements=[Model.__table__.c.provider_key, Model.__table__.c.model_id],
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
        
        cache = get_cache()
        await cache.invalidate_models(provider_key, unique.keys())

        return len(rows)


model_service = ModelService()
