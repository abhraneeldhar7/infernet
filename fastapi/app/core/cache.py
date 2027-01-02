import json
from collections.abc import Iterable

from app.core.entity import Card, InboxItem, Model, User, UserProvider, Workspace
from app.core.redis import get_redis_client


# Cache TTL - 10 minutes
CACHE_TTL_SECONDS = 600


class Cache:
    
    def __init__(self) -> None:
        self._redis = get_redis_client()
        self._ttl = CACHE_TTL_SECONDS

    # Key builders (WITHOUT prefix - RedisClient adds it)
    def _user_key(self, user_id: str) -> str:
        return f"user:{user_id}"

    def _model_key(self, model_id: str) -> str:
        return f"model:{model_id}"

    def _provider_key(self, provider_id: str) -> str:
        return f"provider:id:{provider_id}"

    def _workspace_key(self, workspace_id: str) -> str:
        return f"workspace:{workspace_id}"

    def _card_id_key(self, card_id: str) -> str:
        return f"card:id:{card_id}"

    def _card_hash_key(self, key_hash: str) -> str:
        return f"card:key:{key_hash}"

    def card_usage_key(self, card_id: str) -> str:
        return f"card:usage:{card_id}"
    

    def _cards_for_workspace_key(self, workspace_id: str) -> str:
        return f"cards:workspace:{workspace_id}"

    def _providers_for_workspace_key(self, workspace_id: str) -> str:
        return f"providers:workspace:{workspace_id}"

    def _inbox_key(self, inbox_id: str) -> str:
        return f"inbox:id:{inbox_id}"

    def _inbox_for_user_key(self, user_id: str) -> str:
        return f"inbox:user:{user_id}"

    def _inbox_for_workspace_key(self, workspace_id: str) -> str:
        return f"inbox:workspace:{workspace_id}"

    # Generic serialization
    def _serialize( self, obj: User | Model | Workspace | Card | UserProvider | list) -> str:
        if hasattr(obj, "model_dump"):
            return json.dumps(obj.model_dump(mode="json"))
        if isinstance(obj, list):
            return json.dumps([item.model_dump(mode="json") if hasattr(item, "model_dump") else item for item in obj])
        return json.dumps(obj, default=str)

    def _deserialize(self, data: str, model_cls: type) -> object:
        parsed = json.loads(data)
        return model_cls.model_validate(parsed)

    
    
    async def get_user(self, user_id: str) -> User | None:
        data = await self._redis.get(self._user_key(user_id))
        if data is None:
            return None
        return self._deserialize(data, User)

    async def set_user(self, user_id: str, user: User) -> None:
        await self._redis.set(self._user_key(user_id), self._serialize(user), ex=self._ttl)

    async def invalidate_user(self, user_id: str) -> None:
        await self._redis.delete(self._user_key(user_id))

    
    
    async def get_model(self, model_id: str) -> Model | None:
        data = await self._redis.get(self._model_key(model_id))
        if data is None:
            return None
        return self._deserialize(data, Model)

    async def set_model(self, model: Model) -> None:
        await self._redis.set(self._model_key(str(model.model_id)), self._serialize(model), ex=self._ttl)

    async def invalidate_models(self, model_ids: Iterable[str]) -> None:
        keys = [self._model_key(model_id) for model_id in model_ids]
        if keys:
            await self._redis.delete(*keys)

    
    
    async def get_provider_by_id(self, provider_id: str) -> UserProvider | None:
        data = await self._redis.get(self._provider_key(provider_id))
        if data is None:
            return None
        return self._deserialize(data, UserProvider)

    async def set_provider(self, provider: UserProvider) -> None:
        await self._redis.set(
            self._provider_key(str(provider.provider_id)), self._serialize(provider), ex=self._ttl
        )

    async def invalidate_provider(self, provider_id: str) -> None:
        await self._redis.delete(self._provider_key(provider_id))

    
    
    async def get_workspace(self, workspace_id: str) -> Workspace | None:
        data = await self._redis.get(self._workspace_key(workspace_id))
        if data is None:
            return None
        return self._deserialize(data, Workspace)

    async def set_workspace(self, workspace_id: str, workspace: Workspace) -> None:
        await self._redis.set(self._workspace_key(workspace_id), self._serialize(workspace), ex=self._ttl)

    async def invalidate_workspace(self, workspace_id: str) -> None:
        await self._redis.delete(self._workspace_key(workspace_id))

    
    
    async def get_card_by_id(self, card_id: str) -> Card | None:
        data = await self._redis.get(self._card_id_key(card_id))
        if data is None:
            return None
        return self._deserialize(data, Card)

    async def get_card_by_key_hash(self, key_hash: str) -> Card | None:
        data = await self._redis.get(self._card_hash_key(key_hash))
        if data is None:
            return None
        return self._deserialize(data, Card)

    async def set_card(self, card: Card) -> None:
        data = self._serialize(card)
        await self._redis.set(self._card_id_key(str(card.card_id)), data, ex=self._ttl)
        await self._redis.set(self._card_hash_key(card.key_hash), data, ex=self._ttl)

    async def invalidate_card(self, card_id: str, key_hash: str) -> None:
        await self._redis.delete(self._card_id_key(card_id), self._card_hash_key(key_hash))
        await self.invalidate_card_usage(card_id)

    async def get_card_usage(self, card_id: str) -> int | None:
        data = await self._redis.get(self.card_usage_key(card_id))
        return int(data) if data is not None else None

    async def set_card_usage(self, card_id: str, value: int) -> None:
        await self._redis.set(self.card_usage_key(card_id), str(value), ex=self._ttl)

    async def invalidate_card_usage(self, card_id: str) -> None:
        await self._redis.delete(self.card_usage_key(card_id))

    
    
    async def get_cards_for_workspace(self, workspace_id: str) -> list[Card] | None:
        data = await self._redis.get(self._cards_for_workspace_key(workspace_id))
        if data is None:
            return None
        return [Card.model_validate(item) for item in json.loads(data)]

    async def set_cards_for_workspace(self, workspace_id: str, cards: Iterable[Card]) -> None:
        values = [card.model_dump(mode="json") for card in cards]
        await self._redis.set(
            self._cards_for_workspace_key(workspace_id), json.dumps(values), ex=self._ttl
        )

    async def invalidate_cards_for_workspace(self, workspace_id: str) -> None:
        await self._redis.delete(self._cards_for_workspace_key(workspace_id))



    async def get_providers_for_workspace(self, workspace_id: str) -> list[UserProvider] | None:
        data = await self._redis.get(self._providers_for_workspace_key(workspace_id))
        if data is None:
            return None
        return [UserProvider.model_validate(item) for item in json.loads(data)]

    async def set_providers_for_workspace(
        self, workspace_id: str, providers: Iterable[UserProvider]
    ) -> None:
        values = [provider.model_dump(mode="json") for provider in providers]
        await self._redis.set(
            self._providers_for_workspace_key(workspace_id), json.dumps(values), ex=self._ttl
        )

    async def invalidate_providers_for_workspace(self, workspace_id: str) -> None:
        await self._redis.delete(self._providers_for_workspace_key(workspace_id))

    
    
    
    async def get_inbox(self, inbox_id: str) -> InboxItem | None:
        data = await self._redis.get(self._inbox_key(inbox_id))
        if data is None:
            return None
        return self._deserialize(data, InboxItem)

    async def set_inbox(self, item: InboxItem) -> None:
        await self._redis.set(
            self._inbox_key(str(item.inbox_id)), self._serialize(item), ex=self._ttl
        )

    async def invalidate_inbox(self, inbox_id: str) -> None:
        await self._redis.delete(self._inbox_key(inbox_id))



    async def get_inbox_for_user(self, user_id: str) -> list[InboxItem] | None:
        data = await self._redis.get(self._inbox_for_user_key(user_id))
        if data is None:
            return None
        return [InboxItem.model_validate(item) for item in json.loads(data)]

    async def set_inbox_for_user(self, user_id: str, items: Iterable[InboxItem]) -> None:
        values = [item.model_dump(mode="json") for item in items]
        await self._redis.set(
            self._inbox_for_user_key(user_id), json.dumps(values), ex=self._ttl
        )

    async def invalidate_inbox_for_user(self, user_id: str) -> None:
        await self._redis.delete(self._inbox_for_user_key(user_id))

   
   
    async def get_inbox_for_workspace(self, workspace_id: str) -> list[InboxItem] | None:
        data = await self._redis.get(self._inbox_for_workspace_key(workspace_id))
        if data is None:
            return None
        return [InboxItem.model_validate(item) for item in json.loads(data)]

    async def set_inbox_for_workspace(
        self, workspace_id: str, items: Iterable[InboxItem]
    ) -> None:
        values = [item.model_dump(mode="json") for item in items]
        await self._redis.set(
            self._inbox_for_workspace_key(workspace_id), json.dumps(values), ex=self._ttl
        )

    async def invalidate_inbox_for_workspace(self, workspace_id: str) -> None:
        await self._redis.delete(self._inbox_for_workspace_key(workspace_id))


_cache: Cache | None = None


def get_cache() -> Cache:
    global _cache
    if _cache is None:
        _cache = Cache()
    return _cache