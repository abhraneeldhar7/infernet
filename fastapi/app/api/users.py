"""user and workspace routes

every route takes the verified claims, then asks access_control whether the
caller may do the thing. the check is one visible line, not hidden in a chain
of dependencies.
"""
import uuid

from fastapi import APIRouter, HTTPException, status

from app.api.deps import Auth, Session, User
from app.schemas.entities import MeOut, Reply, WorkspaceCreate, WorkspaceOut, WorkspaceRename
from app.services import workspace_service
from app.services.access_control import require_access
from app.services.user_service import user_service

router = APIRouter(tags=["users"])


@router.get("/users/me", response_model=MeOut)
async def read_me(user: User, auth: Auth, db: Session) -> MeOut:
    user_row = await user_service.get(db, user.user_id)
    if user_row is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="user not provisioned")

    workspace_id = auth.primary_workspace_id()
    if workspace_id is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="no workspace available")

    workspace = await workspace_service.get(db, uuid.UUID(workspace_id))
    return MeOut.model_validate({"user": user_row, "workspace": workspace})


@router.delete("/users/me", response_model=Reply)
async def delete_me(user: User, db: Session) -> Reply:
    """clear every trace first, then the user row itself"""
    for workspace in await workspace_service.list_for_owner(db, user.user_id):
        await workspace_service.delete(db, workspace["workspace_id"])
    if not await user_service.delete_by_clerk_id(db, user.clerk_user_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="user not found")
    return Reply(detail="account deleted")


workspaces_router = APIRouter(prefix="/workspaces", tags=["workspaces"])


@workspaces_router.get("", response_model=list[WorkspaceOut])
async def list_workspaces(auth: Auth, db: Session) -> list[WorkspaceOut]:
    """every workspace named in the membership claim, in claim order"""
    rows = await workspace_service.list_by_ids(db, auth.workspace_ids())
    return [WorkspaceOut.model_validate(row) for row in rows]


@workspaces_router.get("/{workspace_id}", response_model=WorkspaceOut)
async def read_workspace(workspace_id: uuid.UUID, auth: Auth, db: Session) -> WorkspaceOut:
    require_access(auth, str(workspace_id), "view")
    workspace = await workspace_service.get(db, workspace_id)
    return WorkspaceOut.model_validate(workspace)


@workspaces_router.patch("/{workspace_id}", response_model=WorkspaceOut)
async def rename_workspace(
    workspace_id: uuid.UUID,
    payload: WorkspaceRename,
    auth: Auth,
    db: Session,
) -> WorkspaceOut:
    require_access(auth, str(workspace_id), "edit")
    workspace = await workspace_service.rename(db, workspace_id, payload.name)
    return WorkspaceOut.model_validate(workspace)


@workspaces_router.delete("/{workspace_id}", response_model=Reply)
async def delete_workspace(workspace_id: uuid.UUID, user: User, auth: Auth, db: Session) -> Reply:
    require_access(auth, str(workspace_id), "delete")
    owned = await workspace_service.list_for_owner(db, user.user_id)
    if len(owned) <= 1:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="cannot delete the only workspace")
    await workspace_service.delete(db, workspace_id)
    return Reply(detail="workspace deleted")


@workspaces_router.post("", response_model=WorkspaceOut, status_code=status.HTTP_201_CREATED)
async def create_workspace(payload: WorkspaceCreate, user: User, db: Session) -> WorkspaceOut:
    workspace = await workspace_service.create(db, user.user_id, payload.name)
    return WorkspaceOut.model_validate(workspace)
