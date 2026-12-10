"""clerk backend api calls and webhook verification"""
import httpx
from svix.webhooks import Webhook, WebhookVerificationError

from app.core.config import get_settings


class ClerkError(Exception):
    """clerk api rejected the call"""


class WebhookError(Exception):
    """webhook signature missing or invalid"""


def verify_webhook(payload: bytes, headers: dict[str, str]) -> dict:
    """svix signs every webhook with the endpoint secret"""
    try:
        return Webhook(get_settings().CLERK_WEBHOOK_SECRET).verify(payload, headers)
    except WebhookVerificationError as exc:
        raise WebhookError("invalid signature") from exc


async def patch_user_metadata(clerk_user_id: str, public_metadata: dict) -> None:
    """replace the user's public metadata, which is what session claims read from"""
    settings = get_settings()
    url = f"{settings.CLERK_API_URL}/users/{clerk_user_id}/metadata"
    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.patch(
            url,
            headers={"Authorization": f"Bearer {settings.CLERK_SECRET_KEY}"},
            json={"public_metadata": public_metadata},
        )
    if response.status_code >= 300:
        raise ClerkError(f"clerk metadata update failed: {response.status_code}")
