"""user and workspace routes. every workspace id comes from the verified session,
never from the request body."""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import CurrentUser, get_current_user, require_workspace
from app.core.database import get_db
from app.schemas.entities import MeOut, Reply, WorkspaceCreate, WorkspaceOut, WorkspaceRename
from app.services import workspace_service
from app.services.user_service import user_service

router = APIRouter(tags=["users"])

@router.get("/users/me", response_model=MeOut)
async def read_me(
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> MeOut:
    user = await user_service.get(db, current_user.user_id)
    workspace = await workspace_service.get_owned(db, current_user.workspace_id, current_user.user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="user not provisioned")
    return MeOut.model_validate({"user": user, "workspace": workspace})

@router.delete("/users/me", response_model=Reply)
async def delete_me(
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Reply:
    """clear every trace first, then the user row itself"""
    for workspace in await workspace_service.list_for_owner(db, current_user.user_id):
        await workspace_service.delete(db, workspace["workspace_id"])
    if not await user_service.delete_by_clerk_id(db, current_user.clerk_user_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="user not found")
    return Reply(detail="account deleted")


workspaces_router = APIRouter(prefix="/workspaces", tags=["workspaces"])


@workspaces_router.get("", response_model=list[WorkspaceOut])
async def list_workspaces(
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[WorkspaceOut]:
    """every workspace this user can open, read from workspace_members"""
    rows = await workspace_service.list_for_user(db, current_user.user_id)
    return [WorkspaceOut.model_validate(row) for row in rows]


@workspaces_router.get("/{workspace_id}", response_model=WorkspaceOut)
async def read_workspace(
    workspace_id: uuid.UUID = Depends(require_workspace),
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> WorkspaceOut:
    workspace = await workspace_service.get_owned(db, workspace_id, current_user.user_id)
    return WorkspaceOut.model_validate(workspace)


@workspaces_router.patch("/{workspace_id}", response_model=WorkspaceOut)
async def rename_workspace(
    payload: WorkspaceRename,
    workspace_id: uuid.UUID = Depends(require_workspace),
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> WorkspaceOut:
    await workspace_service.get_owned(db, workspace_id, current_user.user_id)
    workspace = await workspace_service.rename(db, workspace_id, payload.name)
    return WorkspaceOut.model_validate(workspace)


@workspaces_router.delete("/{workspace_id}", response_model=Reply)
async def delete_workspace(
    workspace_id: uuid.UUID = Depends(require_workspace),
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Reply:
    await workspace_service.get_owned(db, workspace_id, current_user.user_id)
    if len(await workspace_service.list_for_user(db, current_user.user_id)) <= 1:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="cannot delete the only workspace")
    await workspace_service.delete(db, workspace_id)
    return Reply(detail="workspace deleted")


@workspaces_router.post("", response_model=WorkspaceOut, status_code=status.HTTP_201_CREATED)
async def create_workspace(
    payload: WorkspaceCreate,
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> WorkspaceOut:
    workspace = await workspace_service.create(db, current_user.user_id, payload.name)
    return WorkspaceOut.model_validate(workspace)
