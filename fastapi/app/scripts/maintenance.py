import asyncio
import sys
from pathlib import Path

# make `app` importable when running this script directly from scripts/
ROOT = Path(__file__).resolve().parents[2]  # fastapi/
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sqlmodel import SQLModel

from app.core.database import AsyncSessionLocal, dispose_engine, engine
import app.core.schema


OUTPUT_DIR = Path(__file__).resolve().parent / "output"


async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)


async def clean_slate() -> None:
    sql_path = Path(__file__).resolve().parent / "clean_slate.sql"
    async with AsyncSessionLocal() as db:
        from sqlalchemy import text
        await db.execute(text(sql_path.read_text()))
        await db.commit()
    await dispose_engine()


async def main() -> None:
    while True:
        print("")
        print("infernet maintenance")
        print("1) clean slate db")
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
