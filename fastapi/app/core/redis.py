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

    async def get(self, key: str) -> str | None:
        return await self._client.get(self._key(key))

    async def set(
        self,
        key: str,
        value: str,
        ex: int | None = None,
        nx: bool = False,
    ) -> bool:
        return await self._client.set(self._key(key), value, ex=ex, nx=nx)

    async def delete(self, *keys: str) -> int:
        prefixed = [self._key(k) for k in keys]
        return await self._client.delete(*prefixed)

    async def exists(self, *keys: str) -> int:
        prefixed = [self._key(k) for k in keys]
        return await self._client.exists(*prefixed)

    async def expire(self, key: str, seconds: int) -> bool:
        return await self._client.expire(self._key(key), seconds)

    async def ttl(self, key: str) -> int:
        return await self._client.ttl(self._key(key))

    async def incr(self, key: str) -> int:
        return await self._client.incr(self._key(key))

    async def incrby(self, key: str, amount: int) -> int:
        return await self._client.incrby(self._key(key), amount)

    async def hget(self, name: str, key: str) -> str | None:
        return await self._client.hget(self._key(name), key)

    async def hset(self, name: str, key: str, value: str) -> int:
        return await self._client.hset(self._key(name), key, value)

    async def hgetall(self, name: str) -> dict[str, str]:
        return await self._client.hgetall(self._key(name))

    async def hdel(self, name: str, *keys: str) -> int:
        return await self._client.hdel(self._key(name), *keys)

    async def sadd(self, key: str, *members: str) -> int:
        return await self._client.sadd(self._key(key), *members)

    async def srem(self, key: str, *members: str) -> int:
        return await self._client.srem(self._key(key), *members)

    async def smembers(self, key: str) -> set[str]:
        return await self._client.smembers(self._key(key))

    async def sismember(self, key: str, member: str) -> bool:
        return await self._client.sismember(self._key(key), member)

    async def zadd(self, key: str, mapping: dict[str, float]) -> int:
        return await self._client.zadd(self._key(key), mapping)

    async def zrem(self, key: str, *members: str) -> int:
        return await self._client.zrem(self._key(key), *members)

    async def zrange(
        self,
        key: str,
        start: int,
        end: int,
        desc: bool = False,
        withscores: bool = False,
    ) -> list[str] | list[tuple[str, float]]:
        return await self._client.zrange(
            self._key(key), start, end, desc=desc, withscores=withscores
        )

    async def zrevrange(
        self,
        key: str,
        start: int,
        end: int,
        withscores: bool = False,
    ) -> list[str] | list[tuple[str, float]]:
        return await self._client.zrevrange(
            self._key(key), start, end, withscores=withscores
        )

    async def zcard(self, key: str) -> int:
        return await self._client.zcard(self._key(key))

    async def zcount(self, key: str, min_: float, max_: float) -> int:
        return await self._client.zcount(self._key(key), min_, max_)

    async def clear_prefix(self) -> int:
        keys = [key async for key in self._client.scan_iter(match=f"{self._prefix}*")]
        if not keys:
            return 0
        return await self._client.delete(*keys)

    async def ping(self) -> bool:
        return await self._client.ping()

    async def close(self) -> None:
        await self._client.close()
        await self._client.connection_pool.disconnect()

    @property
    def client(self) -> redis.Redis:
        return self._client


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