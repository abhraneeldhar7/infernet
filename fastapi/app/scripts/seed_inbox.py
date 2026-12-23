import argparse
import asyncio
import random
import sys
import uuid
from datetime import timedelta
from pathlib import Path

# make `app` importable when running this script directly from scripts/
ROOT = Path(__file__).resolve().parents[2]  # fastapi/
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sqlalchemy import select

from app.core.database import AsyncSessionLocal, dispose_engine
from app.core.schema import InboxItem, InboxKind, InboxScope, User, Workspace
from utils.helpers import utcnow

_MESSAGES = [
    (
        "Usage spike detected",
        "Your workspace used **3x more tokens than usual** in the last hour.\n\n- Check the busiest cards\n- Review recent requests\n\n> You can limit a card in its settings.",
    ),
    (
        "Provider key expiring soon",
        "One of your provider API keys will expire in **3 days**.\n\nUpdate it from the Providers page to avoid failed requests.",
    ),
    (
        "New model available",
        "A new model was added to your provider catalogue.\n\n```json\n{\n  \"model\": \"example-model\",\n  \"context_window\": 128000\n}\n```",
    ),
    (
        "Card token limit reached",
        "Card `support-bot` hit its daily token limit.\n\nRequests are blocked until the limit resets or you raise the cap.",
    ),
    (
        "Welcome to Infernet",
        "Here are a few things to get started:\n\n1. Connect a provider\n2. Create a card\n3. Send your first request\n\nSee the documentation for details.",
    ),
    (
        "Payment method reminder",
        "Your billing details are missing. Add a payment method to keep your account active.",
    ),
]


async def seed_inbox(count: int = 20, user_id: str | None = None, workspace_id: uuid.UUID | None = None) -> list[InboxItem]:
    async with AsyncSessionLocal() as db:
        if user_id is None:
            user = (await db.execute(select(User).limit(1))).scalar_one_or_none()
            if user is None:
                print("no users found")
                return []
            user_id = user.user_id
        if workspace_id is None:
            workspace = (await db.execute(select(Workspace).limit(1))).scalar_one_or_none()
            if workspace is None:
                print("no workspaces found")
                return []
            workspace_id = workspace.workspace_id

        now = utcnow()
        rng = random.Random()
        rows: list[InboxItem] = []
        for index in range(count):
            scope = InboxScope.USER if index % 2 == 0 else InboxScope.WORKSPACE
            title, content = _MESSAGES[index % len(_MESSAGES)]
            kind = InboxKind.ALERT if index % 3 == 0 else InboxKind.NOTIFICATION
            rows.append(
                InboxItem(
                    scope=scope,
                    kind=kind,
                    title=f"{title}" if index < len(_MESSAGES) else f"{title} #{index // len(_MESSAGES) + 1}",
                    content=content,
                    user_id=user_id if scope == InboxScope.USER else None,
                    workspace_id=workspace_id if scope == InboxScope.WORKSPACE else None,
                    seen=index % 4 == 0,
                    created_at=now - timedelta(hours=rng.randint(1, 24 * 10), minutes=rng.randint(0, 59)),
                )
            )

        db.add_all(rows)
        await db.commit()
        return rows


async def _main() -> None:
    parser = argparse.ArgumentParser(description="Seed inbox_items with test data.")
    parser.add_argument("--count", type=int, default=20, help="total number of items to insert (default 20)")
    parser.add_argument("--user", type=str, default=None, help="user id for user-scoped items")
    parser.add_argument("--workspace", type=str, default=None, help="workspace id for workspace-scoped items")
    args = parser.parse_args()

    rows = await seed_inbox(
        count=max(1, args.count),
        user_id=args.user,
        workspace_id=uuid.UUID(args.workspace) if args.workspace else None,
    )
    user_count = sum(1 for row in rows if row.scope == InboxScope.USER)
    workspace_count = sum(1 for row in rows if row.scope == InboxScope.WORKSPACE)
    print(f"inserted {len(rows)} inbox items ({user_count} user, {workspace_count} workspace)")
    await dispose_engine()


if __name__ == "__main__":
    asyncio.run(_main())
