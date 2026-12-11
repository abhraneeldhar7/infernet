"""clerk request verification

the clerk backend sdk verifies the session token, fetches the signing keys and
checks the expiry. no local key cache and no manual jwt decoding, the sdk keeps
the jwks cache and handles key rotation.

the session token carries a membership array, one entry per workspace this user
belongs to. reading a role from there costs no database round trip.
"""
from dataclasses import dataclass, field

from clerk_backend_api import AuthenticateRequestOptions, Clerk
from fastapi import Request

from app.core.config import get_settings

clerk_client = Clerk(bearer_auth=get_settings().CLERK_SECRET_KEY)

OWNER = "owner"


@dataclass
class Membership:
    """one workspace the signed in user belongs to"""

    workspace_id: str
    role: str


@dataclass
class VerifiedRequest:
    """the claims of a signed in clerk session, after clerk verified them"""

    user_id: str
    membership: list[Membership] = field(default_factory=list)

    def role_in(self, workspace_id: str) -> str | None:
        for entry in self.membership:
            if entry.workspace_id == workspace_id:
                return entry.role
        return None

    def workspace_ids(self) -> list[str]:
        return [entry.workspace_id for entry in self.membership]

    def primary_workspace_id(self) -> str | None:
        """the workspace to land on when the request names none: an owned one
        first, then any other. the claim order is what clerk stored."""
        for entry in self.membership:
            if entry.role == OWNER:
                return entry.workspace_id
        return self.membership[0].workspace_id if self.membership else None


def _auth_options() -> AuthenticateRequestOptions:
    settings = get_settings()
    parties = [p.strip() for p in settings.CLERK_AUTHORIZED_PARTIES.split(",") if p.strip()]
    return AuthenticateRequestOptions(
        jwt_key=settings.CLERK_JWT_KEY,
        authorized_parties=parties or None,
    )


def _parse_membership(raw: object) -> list[Membership]:
    if not isinstance(raw, list):
        return []
    entries: list[Membership] = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        workspace_id = item.get("workspaceId")
        role = item.get("role")
        if workspace_id and role:
            entries.append(Membership(workspace_id=str(workspace_id), role=str(role)))
    return entries


async def get_verified_request(request: Request) -> VerifiedRequest | None:
    """returns the verified claims, or none when the request is not signed in"""
    request_state = clerk_client.authenticate_request(request, _auth_options())

    if not request_state.is_signed_in:
        return None

    payload = request_state.payload or {}
    user_id = payload.get("sub")
    if not user_id:
        return None

    return VerifiedRequest(
        user_id=str(user_id),
        membership=_parse_membership(payload.get("membership")),
    )
