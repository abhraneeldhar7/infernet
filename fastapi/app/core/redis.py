import redis.asyncio as redis

from app.core.config import get_settings


class RedisClient:
    def __init__(self) -> None:
        settings = get_settings()
        self._prefix = settings.REDIS_KEY_PREFIX
        self._client = redis.from_url(
            settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
            max_connections=10,
        )

    def _key(self, key: str) -> str:
        return f"{self._prefix}{key}"

    async def ping(self) -> bool:
        return bool(await self._client.ping())

    async def get(self, key: str) -> str | None:
        return await self._client.get(self._key(key))

    async def set(self, key: str, value: str, ex: int | None = None) -> bool:
        return await self._client.set(self._key(key), value, ex=ex)

    async def delete(self, *keys: str) -> int:
        prefixed = [self._key(key) for key in keys]
        return await self._client.delete(*prefixed)

    async def clear_prefix(self) -> int:
        keys = [key async for key in self._client.scan_iter(match=f"{self._prefix}*")]
        if not keys:
            return 0
        return await self._client.delete(*keys)

    async def close(self) -> None:
        await self._client.close()
        await self._client.connection_pool.disconnect()


_redis_client: RedisClient | None = None


def get_redis_client() -> RedisClient:
    global _redis_client
    if _redis_client is None:
        _redis_client = RedisClient()
    return _redis_client


async def close_redis() -> None:
    global _redis_client
    if _redis_client is not None:
        await _redis_client.close()
        _redis_client = None


__all__ = ["RedisClient", "get_redis_client", "close_redis"]
