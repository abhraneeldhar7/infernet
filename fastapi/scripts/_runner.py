import asyncio
import sys
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))


async def run(provider_key: str) -> dict[str, Any]:
    """refresh the model index for every connected account of one provider"""
    from sqlalchemy import select

    from app.core.database import AsyncSessionLocal, dispose_engine
    from app.entities import UserProvider
    from app.providers.registry import get_provider
    from app.services import model_index_service

    info = get_provider(provider_key)
    indexed_total = 0
    accounts = 0

    async with AsyncSessionLocal() as db:
        result = await db.execute(select(UserProvider).where(UserProvider.provider_key == provider_key))
        rows = list(result.scalars().all())

        if not rows:
            print(f"[skip] {info.label}: no connected account")
            await dispose_engine()
            return {"provider": provider_key, "accounts": 0, "models": 0}

        for provider in rows:
            accounts += 1
            try:
                model_ids = await model_index_service.index_provider(db, provider)
                await db.commit()
                indexed_total += len(model_ids)
                print(f"[ok] {info.label} {provider.provider_id}: {len(model_ids)} models")
            except Exception as exc:  # noqa: BLE001, one bad key must not stop the rest
                await db.rollback()
                print(f"[fail] {info.label} {provider.provider_id}: {exc}")

    await dispose_engine()
    return {"provider": provider_key, "accounts": accounts, "models": indexed_total}


def main(provider_key: str) -> None:
    from app.providers.registry import REGISTRY

    if provider_key not in REGISTRY:
        print(f"[skip] unknown provider {provider_key}")
        return
    asyncio.run(run(provider_key))
