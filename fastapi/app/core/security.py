"""clerk request verification

the clerk backend sdk verifies the session token, fetches the signing keys and
checks the expiry. no local key cache and no manual jwt decoding, the sdk keeps
the jwks cache and handles key rotation.
"""
from dataclasses import dataclass

from clerk_backend_api import AuthenticateRequestOptions, Clerk
from fastapi import Request

from app.core.config import get_settings

clerk_client = Clerk(bearer_auth=get_settings().CLERK_SECRET_KEY)


def _auth_options() -> AuthenticateRequestOptions:
    settings = get_settings()
    parties = [p.strip() for p in settings.CLERK_AUTHORIZED_PARTIES.split(",") if p.strip()]
    return AuthenticateRequestOptions(
        jwt_key=settings.CLERK_JWT_KEY,
        authorized_parties=parties or None,
    )


@dataclass
class VerifiedRequest:
    """the claims of a signed in clerk session, after clerk verified them"""

    user_id: str
    workspace_id: str | None = None


async def get_verified_request(request: Request) -> VerifiedRequest | None:
    """returns the verified claims, or none when the request is not signed in"""
    request_state = clerk_client.authenticate_request(request, _auth_options())

    if not request_state.is_signed_in:
        return None

    payload = request_state.payload or {}
    user_id = payload.get("sub")
    if not user_id:
        return None

    workspace_id = payload.get("workspace_id")

    return VerifiedRequest(
        user_id=str(user_id),
        workspace_id=str(workspace_id) if workspace_id else None,
    )
