"""who may do what

one place that answers "can this caller do this action in this workspace".
the role comes from the verified membership claim, so checking costs no query.
both the permission table and this module live in app/shared because they are
plain rules with no database or framework behind them.
"""
from app.core.security import VerifiedRequest
from app.shared.permissions import Action, can


def role_in(auth: VerifiedRequest, workspace_id: str) -> str | None:
    """the caller's role in one workspace, or none when they are not a member"""
    return auth.role_in(workspace_id)


def check_access(
    auth: VerifiedRequest,
    workspace_id: str,
    action: Action,
) -> tuple[bool, str | None]:
    """returns (allowed, role). role is none when the caller has no membership"""
    role = role_in(auth, workspace_id)
    if role is None:
        return (False, None)
    return (can(role, action), role)


def require_access(
    auth: VerifiedRequest,
    workspace_id: str,
    action: Action,
) -> str:
    """the role when the action is allowed, otherwise raises"""
    from fastapi import HTTPException

    allowed, role = check_access(auth, workspace_id, action)
    if not allowed:
        raise HTTPException(status_code=403, detail=f"role {role} cannot {action}")
    return role
