from fastapi import HTTPException

from app.core.security import VerifiedRequest
from app.shared.permissions import Action, can


def require_access(auth: VerifiedRequest, workspace_id: str, action: Action) -> str:
    """the caller's role in one workspace, or 403"""
    role = auth.role_in(workspace_id)
    if not can(role, action):
        raise HTTPException(status_code=403, detail=f"role {role} cannot {action}")
    return role or ""


def require_row_access(auth: VerifiedRequest, workspace_id, action: Action) -> None:
    """rows are addressed by their own id, the workspace only authorizes.

    a row belonging to a workspace the caller has no role in is reported as
    missing, so an id cannot be probed for existence.
    """
    if auth.role_in(str(workspace_id)) is None:
        raise HTTPException(status_code=404, detail="not found")
    require_access(auth, str(workspace_id), action)
