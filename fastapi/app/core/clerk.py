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


def _deep_merge(base: dict, overlay: dict) -> dict:
    # existing: {"membership": [{"workspaceId": "1", "role": "owner"}]}
    # input: {"isOnboardingComplete": True}
    # output: {"membership": [{"workspaceId": "1", "role": "owner"}], "isOnboardingComplete": True}
    #
    # existing: {"a": {"x": 1}}
    # input: {"a": {"y": 2}}
    # output: {"a": {"x": 1, "y": 2}}
    #
    # existing: {"a": 1}
    # input: {"a": 2}
    # output: {"a": 2}
    """recursively merge overlay into base, returning a new dict"""
    result = dict(base)
    for key, value in overlay.items():
        if key in result and isinstance(result[key], dict) and isinstance(value, dict):
            result[key] = _deep_merge(result[key], value)
        else:
            result[key] = value
    return result


async def patch_user_metadata(user_id: str, public_metadata: dict) -> None:
    try:
        existing = await clerk_client.users.get_async(user_id=user_id)
        merged = _deep_merge(existing.public_metadata or {}, public_metadata)
        await clerk_client.users.update_metadata_async(
            user_id=user_id,
            public_metadata=merged,
        )
    except Exception as exc:
        raise ClerkError(f"clerk metadata update failed: {exc}") from exc
