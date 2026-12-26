from typing import Literal, TypeAlias

from clerk_backend_api import AuthenticateRequestOptions, Clerk
from fastapi import Request

from app.core import entity
from app.core.config import get_settings

clerk_client = Clerk(bearer_auth=get_settings().CLERK_SECRET_KEY)


class VerifiedRequest(entity.ClerkSessionClaim):
    """the claims of a signed in clerk session, after clerk verified them"""

    user_id: str

    def role_in(self, workspace_id: str) -> str | None:
        for entry in self.membership:
            if entry.workspaceId == workspace_id:
                return entry.role
        return None

    def workspace_ids(self) -> list[str]:
        return [entry.workspaceId for entry in self.membership]


def _auth_options() -> AuthenticateRequestOptions:
    settings = get_settings()
    parties = [p.strip() for p in settings.CLERK_AUTHORIZED_PARTIES.split(",") if p.strip()]
    return AuthenticateRequestOptions(
        jwt_key=settings.CLERK_JWT_KEY,
        authorized_parties=parties or None,
    )


def _parse_session_claim(payload: dict, user_id: str) -> VerifiedRequest:
    data = {**payload, "user_id": user_id}
    data = {k: v for k, v in data.items() if v is not None}
    return VerifiedRequest.model_validate(data)


def get_verified_request(request: Request) -> VerifiedRequest | None:
    """returns the verified claims, or none when the request is not signed in"""
    request_state = clerk_client.authenticate_request(request, _auth_options())

    if not request_state.is_signed_in:
        return None

    payload = request_state.payload or {}
    user_id = payload.get("sub")
    if not user_id:
        return None

    return _parse_session_claim(payload, str(user_id))


WorkspaceRole: TypeAlias = Literal["owner", "admin", "member"]

Action: TypeAlias = Literal[
    "view-card",
    "create-card",
    "edit-card",
    "delete-card",
    "view-provider",
    "create-provider",
    "edit-provider",
    "delete-provider",
    "view-workspace",
    "edit-workspace",
    "delete-workspace",
    "burn-data",
    "view-usage",
    "manage-members",
]

ROLE_PERMISSIONS: dict[WorkspaceRole, set[Action]] = {
    "owner": {
        "view-card",
        "create-card",
        "edit-card",
        "delete-card",
        "view-provider",
        "create-provider",
        "edit-provider",
        "delete-provider",
        "view-workspace",
        "edit-workspace",
        "delete-workspace",
        "burn-data",
        "view-usage",
        "manage-members",
    },
    "admin": {
        "view-card",
        "create-card",
        "edit-card",
        "delete-card",
        "view-provider",
        "create-provider",
        "edit-provider",
        "delete-provider",
        "view-workspace",
        "edit-workspace",
        "delete-workspace",
        "burn-data",
        "view-usage",
        "manage-members",
    },
    "member": {
        "view-card",
        "create-card",
        "view-provider",
        "create-provider",
        "view-workspace",
        "view-usage",
    },
}


def can(role: str | None, action: Action) -> bool:
    """true when the role is allowed to perform the action"""
    if not role:
        return False
    return action in ROLE_PERMISSIONS.get(role, set())  # type: ignore[arg-type]
