from typing import Literal, TypeAlias

WorkspaceRole: TypeAlias = Literal["owner", "admin", "member"]

Action: TypeAlias = Literal[
    "view",
    "create",
    "edit",
    "delete",
    "manage_members",
]

ROLE_PERMISSIONS: dict[WorkspaceRole, set[Action]] = {
    "owner": {"view", "create", "edit", "delete", "manage_members"},
    "admin": {"view", "create", "edit", "delete", "manage_members"},
    "member": {"view", "create"},
}


def can(role: str | None, action: Action) -> bool:
    """true when the role is allowed to perform the action"""
    if not role:
        return False
    return action in ROLE_PERMISSIONS.get(role, set())  # type: ignore[arg-type]
