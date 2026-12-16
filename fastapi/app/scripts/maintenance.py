import asyncio
import sys
from pathlib import Path

# make `app` importable when running this script directly from scripts/
ROOT = Path(__file__).resolve().parents[2]  # fastapi/
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sqlmodel import SQLModel

from app.core.database import AsyncSessionLocal, dispose_engine, engine
from app.core.storage import get_storage
import app.core.schema


OUTPUT_DIR = Path(__file__).resolve().parent / "output"


async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)


async def _thanos_snap_db(db) -> None:
    sql_path = Path(__file__).resolve().parent / "clean_slate.sql"
    from sqlalchemy import text
    await db.execute(text(sql_path.read_text()))


def _thanos_snap_storage(storage) -> None:
    paginator = storage.client.get_paginator("list_objects_v2")
    for page in paginator.paginate(Bucket=storage.bucket, Prefix="users/"):
        keys = [obj["Key"] for obj in page.get("Contents", [])]
        if not keys:
            continue
        storage.client.delete_objects(
            Bucket=storage.bucket,
            Delete={"Objects": [{"Key": k} for k in keys]},
        )


async def clean_slate() -> None:
    async with AsyncSessionLocal() as db:
        await _thanos_snap_db(db)
        await db.commit()

    storage = get_storage()
    await asyncio.to_thread(_thanos_snap_storage, storage)

    await dispose_engine()


async def main() -> None:
    while True:
        print("")
        print("infernet maintenance")
        print("1) Thanos snap db and storage")
        print("2) create tables")
        print("3) scrape models")
        print("4) sync prices")
        print("5) exit")
        print("")
        choice = input("select: ").strip()

        if choice == "1":
            confirm = input("type YES to confirm: ").strip()
            if confirm == "YES":
                await clean_slate()
                print("db wiped")
            else:
                print("cancelled")
        elif choice == "2":
            await init_db()
            print("tables created")
        elif choice == "3":
            mode = input("mode [local/prod]: ").strip() or "local"
            skip = input("skip recent synced (23h) [y/N]: ").strip().lower() == "y"
            from app.scripts.sync_models import sync_models

            results = await sync_models(local=(mode == "local"), skip_recent_synced=skip)
            for r in results:
                if r.error:
                    print(f"  {r.provider_key}: ERROR - {r.error}")
                else:
                    print(f"  {r.provider_key}: {r.models} models")
        elif choice == "4":
            mode = input("mode [local/prod]: ").strip() or "local"
            skip = input("skip recent synced (23h) [y/N]: ").strip().lower() == "y"
            from app.scripts.sync_prices import sync_prices

            written = await sync_prices(local=(mode == "local"), skip_recent_synced=skip)
            for k, v in written.items():
                print(f"  {k}: {v} prices")
        elif choice == "5":
            break
        else:
            print("invalid")


if __name__ == "__main__":
    asyncio.run(main())
