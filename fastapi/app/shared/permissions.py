from typing import Literal, TypeAlias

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
