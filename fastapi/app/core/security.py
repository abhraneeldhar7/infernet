from dataclasses import dataclass, field
from typing import Literal, TypeAlias

from clerk_backend_api import AuthenticateRequestOptions, Clerk
from fastapi import Request

from app.core.config import get_settings
from app.core.schema import WorkspaceMemberRole

clerk_client = Clerk(bearer_auth=get_settings().CLERK_SECRET_KEY)


@dataclass
class Membership:
    """one workspace the signed in user belongs to"""

    workspace_id: str
    role: WorkspaceMemberRole


@dataclass
class VerifiedRequest:
    """the claims of a signed in clerk session, after clerk verified them"""

    user_id: str
    is_onboarding_complete: bool = False
    membership: list[Membership] = field(default_factory=list)

    def role_in(self, workspace_id: str) -> str | None:
        for entry in self.membership:
            if entry.workspace_id == workspace_id:
                return entry.role
        return None

    def workspace_ids(self) -> list[str]:
        return [entry.workspace_id for entry in self.membership]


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
            try:
                entries.append(
                    Membership(workspace_id=str(workspace_id), role=WorkspaceMemberRole(str(role)))
                )
            except ValueError:
                continue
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
        is_onboarding_complete=payload.get("isOnboardingComplete") is True,
        membership=_parse_membership(payload.get("membership")),
    )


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
    "view-usage",
    "manage_members",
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
        "view-usage",
        "manage_members",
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
        "view-usage",
        "manage_members",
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
