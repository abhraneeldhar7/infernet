from fastapi import HTTPException

from app.core.security import VerifiedRequest
from app.shared.permissions import Action, can


def require_access(auth: VerifiedRequest, workspace_id: str, action: Action) -> str:
    """the caller's role in one workspace, or 403"""
    role = auth.role_in(workspace_id)
    if not can(role, action):
        raise HTTPException(status_code=403, detail=f"role {role} cannot {action}")
    return role or ""