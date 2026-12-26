import asyncio
import sys
import uuid
from pathlib import Path

from dotenv import load_dotenv

# make `app` importable when running this script directly from scripts/
ROOT = Path(__file__).resolve().parents[2]  # fastapi/
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

# load provider API keys and other secrets from fastapi/.env
load_dotenv(ROOT / ".env", override=False)

from sqlmodel import SQLModel

from app.core import schema  # noqa: F401  # register table models on SQLModel.metadata
from app.core.database import dispose_engine, engine
from app.core.redis import close_redis, get_redis_client
from app.core.storage import get_storage


OUTPUT_DIR = Path(__file__).resolve().parent / "output"


async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)


async def _thanos_snap_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.drop_all)


async def clean_slate() -> None:
    await _thanos_snap_db()
    await get_storage().clear()
    await get_redis_client().clear_prefix()
    await close_redis()

    await dispose_engine()


async def main() -> None:
    while True:
        print("")
        print("infernet maintenance")
        print("1) Thanos snap db and storage")
        print("2) create tables")
        print("3) sync models and prices")
        print("4) seed inbox")
        print("5) seed usage")
        print("6) exit")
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
            from app.scripts.sync_models_catalogue import sync_models_catalogue

            results = await sync_models_catalogue(local=(mode == "local"))
            for r in results:
                if r.error:
                    print(f"  {r.provider_key}: ERROR - {r.error}")
                else:
                    print(f"  {r.provider_key}: {r.models} models, {r.prices} prices")
        elif choice == "4":
            from app.core.entity import InboxScope
            from app.scripts.seed_inbox import seed_inbox

            count = int(input("count [20]: ").strip() or "20")
            user_id = input("user id [auto]: ").strip() or None
            workspace_id = input("workspace id [auto]: ").strip() or None
            rows = await seed_inbox(
                count=max(1, count),
                user_id=user_id,
                workspace_id=uuid.UUID(workspace_id) if workspace_id else None,
            )
            user_count = sum(1 for row in rows if row.scope == InboxScope.USER)
            workspace_count = sum(1 for row in rows if row.scope == InboxScope.WORKSPACE)
            print(f"inserted {len(rows)} inbox items ({user_count} user, {workspace_count} workspace)")
        elif choice == "5":
            from app.scripts.seed_usage import _print_summary, seed_usage

            days = int(input("days [30]: ").strip() or "30")
            per_day = int(input("per day [12]: ").strip() or "12")
            workspace_id = input("workspace id [all]: ").strip() or None
            seed_raw = input("seed [random]: ").strip()
            seed = int(seed_raw) if seed_raw else None
            rows = await seed_usage(
                days=max(1, days),
                per_day=max(1, per_day),
                workspace_id=uuid.UUID(workspace_id) if workspace_id else None,
                seed=seed,
            )
            _print_summary(rows)
        elif choice == "6":
            break
        else:
            print("invalid")


if __name__ == "__main__":
    asyncio.run(main())
