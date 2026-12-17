from __future__ import annotations

import json
from collections.abc import Iterable
from typing import TYPE_CHECKING

from app.core.redis import get_redis_client

if TYPE_CHECKING:
    from app.core.schema import User, Model, Workspace, Card, UserProvider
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

    def _provider_id_key(self, provider_id: str) -> str:
        return f"provider:id:{provider_id}"

    def _workspace_key(self, workspace_id: str) -> str:
        return f"workspace:{workspace_id}"

    def _card_id_key(self, card_id: str) -> str:
        return f"card:id:{card_id}"

    def _card_key_hash_key(self, key_hash: str) -> str:
        return f"card:key:{key_hash}"

    # Generic serialization
    def _serialize(self, obj: User | Model | Workspace | Card | UserProvider | ProviderCatalogueResponse | list) -> str:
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

    async def invalidate_models(self, provider_key: str, model_ids: Iterable[str]) -> None:
        keys = [self._model_key(provider_key, model_id) for model_id in model_ids]
        if keys:
            await self._redis.delete(*keys)

    # UserProvider cache (by id)
    async def get_provider_by_id(self, provider_id: str) -> UserProvider | None:
        from app.core.schema import UserProvider

        data = await self._redis.get(self._provider_id_key(provider_id))
        if data is None:
            return None
        return self._deserialize(data, UserProvider)

    async def set_provider(self, provider: UserProvider) -> None:
        await self._redis.set(
            self._provider_id_key(str(provider.provider_id)), self._serialize(provider), ex=self._ttl
        )

    async def invalidate_provider(self, provider_id: str) -> None:
        await self._redis.delete(self._provider_id_key(provider_id))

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

    # Workspace cache
    async def get_workspace(self, workspace_id: str) -> Workspace | None:
        from app.core.schema import Workspace

        data = await self._redis.get(self._workspace_key(workspace_id))
        if data is None:
            return None
        return self._deserialize(data, Workspace)

    async def set_workspace(self, workspace_id: str, workspace: Workspace) -> None:
        await self._redis.set(self._workspace_key(workspace_id), self._serialize(workspace), ex=self._ttl)

    async def invalidate_workspace(self, workspace_id: str) -> None:
        await self._redis.delete(self._workspace_key(workspace_id))

    # Card cache (same card stored under id key and key_hash key)
    async def get_card_by_id(self, card_id: str) -> Card | None:
        from app.core.schema import Card

        data = await self._redis.get(self._card_id_key(card_id))
        if data is None:
            return None
        return self._deserialize(data, Card)

    async def get_card_by_key_hash(self, key_hash: str) -> Card | None:
        from app.core.schema import Card

        data = await self._redis.get(self._card_key_hash_key(key_hash))
        if data is None:
            return None
        return self._deserialize(data, Card)

    async def set_card(self, card: Card) -> None:
        data = self._serialize(card)
        await self._redis.set(self._card_id_key(str(card.card_id)), data, ex=self._ttl)
        await self._redis.set(self._card_key_hash_key(card.key_hash), data, ex=self._ttl)

    async def invalidate_card(self, card_id: str, key_hash: str) -> None:
        await self._redis.delete(self._card_id_key(card_id), self._card_key_hash_key(key_hash))


_cache: Cache | None = None


def get_cache() -> Cache:
    global _cache
    if _cache is None:
        _cache = Cache()
    return _cache


__all__ = ["Cache", "get_cache"]