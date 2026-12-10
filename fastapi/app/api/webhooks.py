"""clerk webhooks. signature is checked before any row is touched."""
import logging

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clerk import WebhookError, verify_webhook
from app.core.database import get_db
from app.services import webhook_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/webhooks", tags=["webhooks"])


@router.post("/clerk")
async def clerk_webhook(
    request: Request,
    db: AsyncSession = Depends(get_db),
    svix_id: str | None = Header(default=None),
    svix_timestamp: str | None = Header(default=None),
    svix_signature: str | None = Header(default=None),
) -> dict:
    """user.created provisions the user and their first workspace,
    user.deleted clears every trace in the cascade."""
    body = await request.body()
    headers = {
        "svix-id": svix_id or "",
        "svix-timestamp": svix_timestamp or "",
        "svix-signature": svix_signature or "",
    }

    try:
        event = verify_webhook(body, headers)
    except WebhookError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid webhook signature") from exc

    event_type = event.get("type")
    handler = webhook_service.HANDLERS.get(event_type)
    if handler is None:
        return {"ok": True, "ignored": event_type}

    try:
        result = await handler(db, event.get("data") or {})
    except KeyError as exc:
        logger.warning("webhook %s missing field %s", event_type, exc)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="malformed event") from exc

    return {"ok": True, "event": event_type, **result}
