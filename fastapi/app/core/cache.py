from __future__ import annotations

import json
from typing import TYPE_CHECKING

from app.core.redis import get_redis_client

if TYPE_CHECKING:
    from app.core.schema import User, Model
    from app.services.provider_service import ProviderCatalogueResponse


# Cache TTL - 10 minutes
CACHE_TTL_SECONDS = 600


class Cache:
    """Typed cache layer with JSON serialization.

    Keys are prefixed by RedisClient with REDIS_KEY_PREFIX (default: infernet:)
    """

    def __init__(self) -> None:
        self._redis = get_redis_client()
        self._ttl = CACHE_TTL_SECONDS

    # Key builders (WITHOUT prefix - RedisClient adds it)
    def _user_key(self, user_id: str) -> str:
        return f"user:{user_id}"

    def _model_key(self, provider_key: str, model_id: str) -> str:
        return f"model:{provider_key}:{model_id}"

    def _providers_catalog_key(self) -> str:
        return "providers_catalog"

    # Generic serialization
    def _serialize(self, obj: User | Model | ProviderCatalogueResponse | list) -> str:
        if hasattr(obj, "model_dump"):
            return json.dumps(obj.model_dump(mode="json"))
        if isinstance(obj, list):
            return json.dumps([item.model_dump(mode="json") if hasattr(item, "model_dump") else item for item in obj])
        return json.dumps(obj, default=str)

    def _deserialize(self, data: str, model_cls: type) -> object:
        parsed = json.loads(data)
        return model_cls.model_validate(parsed)

    # User cache
    async def get_user(self, user_id: str) -> User | None:
        from app.core.schema import User

        data = await self._redis.get(self._user_key(user_id))
        if data is None:
            return None
        return self._deserialize(data, User)

    async def set_user(self, user_id: str, user: User) -> None:
        await self._redis.set(self._user_key(user_id), self._serialize(user), ex=self._ttl)

    async def invalidate_user(self, user_id: str) -> None:
        await self._redis.delete(self._user_key(user_id))

    # Model cache (provider_key:model_id as single entity, TTL only)
    async def get_model(self, provider_key: str, model_id: str) -> Model | None:
        from app.core.schema import Model

        data = await self._redis.get(self._model_key(provider_key, model_id))
        if data is None:
            return None
        return self._deserialize(data, Model)

    async def set_model(self, provider_key: str, model_id: str, model: Model) -> None:
        await self._redis.set(self._model_key(provider_key, model_id), self._serialize(model), ex=self._ttl)

    # Providers catalog cache (providers + model counts)
    async def get_providers_catalog(self) -> list[ProviderCatalogueResponse] | None:
        from app.services.provider_service import ProviderCatalogueResponse

        data = await self._redis.get(self._providers_catalog_key())
        if data is None:
            return None
        parsed = json.loads(data)
        return [ProviderCatalogueResponse.model_validate(item) for item in parsed]

    async def set_providers_catalog(self, catalog: list[ProviderCatalogueResponse]) -> None:
        await self._redis.set(self._providers_catalog_key(), self._serialize(catalog), ex=self._ttl)

    async def invalidate_providers_catalog(self) -> None:
        await self._redis.delete(self._providers_catalog_key())


_cache: Cache | None = None


def get_cache() -> Cache:
    global _cache
    if _cache is None:
        _cache = Cache()
    return _cache


__all__ = ["Cache", "get_cache"]