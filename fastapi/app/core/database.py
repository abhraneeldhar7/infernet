"""async engine and session factory

the connection string comes from env untouched. sqlalchemy treats any value
after ? as a driver option, so sslmode and channel_binding are moved into
asyncpg's connect_args instead of being sent verbatim.
"""
from collections.abc import AsyncIterator
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import get_settings


def _async_url(raw: str) -> tuple[str, dict]:
    parts = urlsplit(raw)
    scheme = parts.scheme

    if scheme in ("postgres", "postgresql"):
        scheme = "postgresql+asyncpg"
    elif scheme == "postgresql+psycopg":
        scheme = "postgresql+asyncpg"

    query = dict(parse_qsl(parts.query))
    connect_args: dict = {"statement_cache_size": 0}
    if "sslmode" in query:
        connect_args["ssl"] = query.pop("sslmode")
    if "channel_binding" in query:
        connect_args["server_settings"] = {"channel_binding": query.pop("channel_binding")}

    clean = urlunsplit((scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))
    return clean, connect_args


_url, _connect_args = _async_url(get_settings().DATABASE_URL)

engine = create_async_engine(_url, connect_args=_connect_args, pool_pre_ping=True)

AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False, autoflush=False)


async def get_db() -> AsyncIterator[AsyncSession]:
    """one session per request, committed on success and rolled back on error"""
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


async def dispose_engine() -> None:
    await engine.dispose()


__all__ = ["AsyncSessionLocal", "dispose_engine", "engine", "get_db"]
