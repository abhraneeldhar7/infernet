import asyncio
import hmac

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clerk import WebhookError, verify_webhook
from app.core.config import get_settings
from app.core.database import get_db
from app.services.user_service import user_service
from app.services.workspace_service import workspace_service

router = APIRouter(prefix="/webhooks", tags=["webhooks"])


@router.post("/clerk", status_code=status.HTTP_204_NO_CONTENT)
# clerk user webhook: provisions users and workspaces on user.created, cleans up on user.deleted
async def clerk_webhook(
    request: Request,
    db: AsyncSession = Depends(get_db),
    svix_id: str | None = Header(default=None),
    svix_timestamp: str | None = Header(default=None),
    svix_signature: str | None = Header(default=None),
) -> None:
    try:
        event = verify_webhook(
            await request.body(),
            {
                "svix-id": svix_id or "",
                "svix-timestamp": svix_timestamp or "",
                "svix-signature": svix_signature or "",
            },
        )
    except WebhookError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid webhook signature")

    data = event["data"]

    if event["type"] == "user.created":
        user = await user_service.create(
            db, data["id"], data["email_addresses"][0]["email_address"], data.get("first_name")
        )
        await workspace_service.create(db, user.user_id)

    elif event["type"] == "user.deleted":
        user = await user_service.find_by_clerk_id(db, data["id"])
        if user is not None:
            for workspace in await workspace_service.list_for_user(db, user.user_id):
                await workspace_service.delete(db, workspace.workspace_id)
            await user_service.delete_by_clerk_id(db, data["id"])


@router.post("/cron/sync-prices", status_code=status.HTTP_202_ACCEPTED)
# github actions calls this once a day to trigger a background model price sync
async def sync_prices_webhook(x_cron_secret: str | None = Header(default=None)) -> dict:
    if not x_cron_secret or not hmac.compare_digest(x_cron_secret, get_settings().PRICE_SYNC_SECRET):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid cron secret")

    asyncio.create_task(_sync_prices())
    return {"started": True}


async def _sync_prices() -> None:
    from app.scripts.sync_prices import sync_prices

    await sync_prices()
