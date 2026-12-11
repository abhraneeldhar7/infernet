import uuid

from fastapi import APIRouter

from app.endpoints.deps import Auth, Session
from app.core.schema import Workspace
from app.services.access_control import require_access
from app.services.workspace_service import workspace_service

router = APIRouter(prefix="/workspaces", tags=["workspaces"])


@router.get("/list-available")
# list workspaces the caller has access to
async def list_available(auth: Auth, db: Session) -> list[Workspace]:
    return await workspace_service.list_by_ids(db, auth.workspace_ids())


@router.get("/{workspace_id}")
# get workspace details by id
async def read_workspace(workspace_id: uuid.UUID, auth: Auth, db: Session) -> Workspace:
    require_access(auth, str(workspace_id), "view-workspace")
    return await workspace_service.get(db, workspace_id)


@router.patch("/{workspace_id}")
# update workspace name
async def update_workspace(workspace_id: uuid.UUID, payload: Workspace, auth: Auth, db: Session) -> Workspace:
    require_access(auth, str(workspace_id), "edit-workspace")
    workspace = await workspace_service.get(db, workspace_id)
    return await workspace_service.update(db, workspace, {"name": payload.name})
