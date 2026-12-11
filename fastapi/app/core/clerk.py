import base64
import hashlib
import hmac
import json
import time

from app.core.config import get_settings
from app.core.security import clerk_client


class ClerkError(Exception):
    """clerk api rejected the call"""


class WebhookError(Exception):
    """webhook signature missing or invalid"""


def verify_webhook(payload: bytes, headers: dict[str, str]) -> dict:
    """svix signs every webhook with the endpoint secret"""
    message_id = headers.get("svix-id", "")
    timestamp = headers.get("svix-timestamp", "")
    signature = headers.get("svix-signature", "")
    secret = get_settings().CLERK_WEBHOOK_SECRET.removeprefix("whsec_")
    if not message_id or not timestamp or not signature:
        raise WebhookError("missing signature headers")
    if abs(time.time() - int(timestamp)) > 300:
        raise WebhookError("signature expired")

    key = base64.b64decode(secret)
    signed = hmac.new(key, f"{message_id}.{timestamp}.{payload.decode()}".encode(), hashlib.sha256).digest()
    expected = base64.b64encode(signed).decode()
    if not any(hmac.compare_digest(expected, part.removeprefix("v1,")) for part in signature.split()):
        raise WebhookError("invalid signature")

    return json.loads(payload)


async def patch_user_metadata(clerk_user_id: str, public_metadata: dict) -> None:
    """replace the user's public metadata, which is what session claims read from"""
    try:
        clerk_client.users.update_user_metadata(
            user_id=clerk_user_id,
            public_metadata=public_metadata,
        )
    except Exception as exc:
        raise ClerkError(f"clerk metadata update failed: {exc}") from exc
