import uuid

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.endpoints.deps import Auth, Session
from app.core.schema import User, Workspace
from app.services.access_control import require_access
from app.services.workspace_service import workspace_service
from sqlmodel import SQLModel
from utils.limits import WORKSPACE_NAME_MAX, WORKSPACE_NAME_MIN


class WorkspaceUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=WORKSPACE_NAME_MIN, max_length=WORKSPACE_NAME_MAX)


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
async def read_active(auth: Auth, db: Session, workspace_id: str | None = None) -> WorkspaceActive:
    workspaces = await workspace_service.list_by_ids(db, auth.workspace_ids())
    active = next((item for item in workspaces if str(item.workspace_id) == workspace_id), None)
    return WorkspaceActive(active=active or (workspaces[0] if workspaces else None), workspaces=workspaces)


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
