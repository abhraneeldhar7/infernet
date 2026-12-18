import uuid

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field

from app.endpoints.deps import Auth, Session
from app.core.schema import User, Workspace
from app.services.access_control import require_access
from app.services.workspace_service import workspace_service
from sqlmodel import SQLModel
from utils.limits import WORKSPACE_NAME_MAX, WORKSPACE_NAME_MIN


class WorkspaceUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=WORKSPACE_NAME_MIN, max_length=WORKSPACE_NAME_MAX)


class WorkspaceSetActive(BaseModel):
    workspace_id: uuid.UUID


class WorkspaceActive(SQLModel):
    active: Workspace | None = None
    workspaces: list[Workspace] = Field(default_factory=list)


router = APIRouter(prefix="/workspaces", tags=["workspaces"])


@router.get("/list-available")
# list workspaces the caller has access to
async def list_available(auth: Auth, db: Session) -> list[Workspace]:
    return await workspace_service.list_by_ids(db, auth.workspace_ids())


@router.get("/active")
# resolve the active workspace, falling back to the first available one
async def read_active(
    auth: Auth,
    db: Session,
    new_user: bool = False,
) -> WorkspaceActive:
    if new_user:
        workspaces = await workspace_service.list_for_user(db, auth.user_id)
        active = workspaces[0] if workspaces else None
    else:
        workspaces = await workspace_service.list_by_ids(db, auth.workspace_ids())
        last_workspace_id = await workspace_service.get_last_workspace_id(auth.user_id)
        active = next((item for item in workspaces if str(item.workspace_id) == last_workspace_id), None)
        active = active or (workspaces[0] if workspaces else None)
        if active is not None:
            require_access(auth, str(active.workspace_id), "view-workspace")
    return WorkspaceActive(active=active, workspaces=workspaces)


@router.put("/active")
# remember the workspace the user switched to
async def set_active(payload: WorkspaceSetActive, auth: Auth, db: Session) -> WorkspaceActive:
    require_access(auth, str(payload.workspace_id), "view-workspace")
    workspaces = await workspace_service.list_by_ids(db, auth.workspace_ids())
    active = next((item for item in workspaces if item.workspace_id == payload.workspace_id), None)
    if active is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="workspace not found")
    await workspace_service.set_last_workspace_id(auth.user_id, str(active.workspace_id))
    return WorkspaceActive(active=active, workspaces=workspaces)


@router.get("/{workspace_id}")
# get workspace details by id
async def read_workspace(workspace_id: uuid.UUID, auth: Auth, db: Session) -> Workspace:
    require_access(auth, str(workspace_id), "view-workspace")
    return await workspace_service.get(db, workspace_id)


@router.get("/{workspace_id}/members")
# list users that are members of a workspace
async def read_workspace_members(workspace_id: uuid.UUID, auth: Auth, db: Session) -> list[User]:
    require_access(auth, str(workspace_id), "view-workspace")
    return await workspace_service.list_member_users(db, workspace_id)


@router.patch("/{workspace_id}")
# update workspace name
async def update_workspace(workspace_id: uuid.UUID, payload: WorkspaceUpdate, auth: Auth, db: Session) -> Workspace:
    require_access(auth, str(workspace_id), "edit-workspace")
    workspace = await workspace_service.get(db, workspace_id)
    changes = payload.model_dump(exclude_unset=True)
    return await workspace_service.update(db, workspace, changes)
