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
from app.core.entity import InboxKind, InboxScope
from app.core.schema import InboxItemTable, UserTable, WorkspaceTable
from utils.helpers import utcnow

_MESSAGES = [
    (
        "Usage spike detected",
        """## Usage spike detected

Your workspace used ==**3x more tokens than usual**== in the last hour.

### Top cards

| Card | Requests | Tokens |
| --- | ---: | ---: |
| `support-bot` | 1,204 | 2.4M |
| `docs-assistant` | 318 | 640K |
| `summarizer` | 97 | 210K |

### What to check

1. Open the busiest cards
   - Look for retry storms
   - Check unusually large prompts
2. Review recent requests
3. Confirm the active provider keys

> **Tip:** You can limit a card in its settings. See [the docs](https://example.com/docs/limits) for details.

---

*This is an automated alert.*""",
    ),
    (
        "Provider key expiring soon",
        """## Provider key expiring soon

One of your provider API keys will expire in **3 days**. Update it from the Providers page to avoid failed requests.

### Affected key

- Provider: `openai`
- Key: `sk-...f4a2`
- Status: ~~active~~ *expiring soon*

```bash
# rotate the key before it expires
curl -X PATCH https://api.example.com/providers/key \\
  -H "Authorization: Bearer $TOKEN"
```

> **Note:** Requests will start failing with `401 Unauthorized` once the key expires.""",
    ),
    (
        "New model available",
        """## New model available

A new model was added to your provider catalogue.

```json
{
  "model": "example-model",
  "context_window": 128000,
  "pricing": {
    "input_per_1m": 0.5,
    "output_per_1m": 1.5
  }
}
```

### Capabilities

- [x] Streaming
- [x] Tools
- [ ] Vision
- [x] JSON mode

```python
client.chat(
    model="example-model",
    messages=[{"role": "user", "content": "Hello"}],
)
```

Read the [release notes](https://example.com/releases) for more.""",
    ),
    (
        "Card token limit reached",
        """## Card token limit reached

Card `support-bot` hit its **daily token limit**.

Requests are blocked until the limit resets or you raise the cap.

```yaml
card: support-bot
limit: 1000000
window: day
```

### Options

| Action | Effect | When |
| --- | --- | --- |
| Wait | Resets automatically | Midnight UTC |
| Raise cap | Unblocks immediately | Manual |

> *Reminder:* raising the cap may increase your bill.

```ts
await cards.update(cardId, {
  token_limit: 2_000_000,
  token_limit_window: "day",
});
```""",
    ),
    (
        "Welcome to Infernet",
        """# Welcome to Infernet

Here are a few things to get started:

1. **Connect a provider**
2. **Create a card**
3. **Send your first request**

### Quick start

```bash
infernet login
infernet cards create --name my-card
```

> *Need help?* Read the [documentation](https://example.com/docs) or open a support ticket.

- `providers` - manage API keys
- `cards` - create and limit cards
- `usage` - inspect request logs

==You're all set.==""",
    ),
    (
        "Payment method reminder",
        """## Payment method reminder

Your billing details are missing. Add a payment method to keep your account active.

### Plan summary

| Plan | Price | Renews |
| --- | ---: | --- |
| Pro | $20/mo | Monthly |

If no payment method is added, your workspace will be **paused** after *7 days*.

```http
POST /billing/payment-methods HTTP/1.1
Host: api.example.com
Content-Type: application/json

{"type": "card"}
```

See [billing settings](https://example.com/billing) to update your details.""",
    ),
]


async def seed_inbox(count: int = 20, user_id: str | None = None, workspace_id: uuid.UUID | None = None) -> list[InboxItemTable]:
    async with AsyncSessionLocal() as db:
        if user_id is None:
            user = (await db.execute(select(UserTable).limit(1))).scalar_one_or_none()
            if user is None:
                print("no users found")
                return []
            user_id = user.user_id
        if workspace_id is None:
            workspace = (await db.execute(select(WorkspaceTable).limit(1))).scalar_one_or_none()
            if workspace is None:
                print("no workspaces found")
                return []
            workspace_id = workspace.workspace_id

        now = utcnow()
        rng = random.Random()
        rows: list[InboxItemTable] = []
        for index in range(count):
            scope = InboxScope.USER if index % 2 == 0 else InboxScope.WORKSPACE
            title, content = _MESSAGES[index % len(_MESSAGES)]
            kind = InboxKind.ALERT if index % 3 == 0 else InboxKind.NOTIFICATION
            rows.append(
                InboxItemTable(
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
