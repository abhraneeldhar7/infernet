import io
import uuid

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status
from PIL import Image
from pydantic import BaseModel, Field
from sqlmodel import SQLModel

from app.core.schema import (
    Workspace,
    WorkspaceMember,
    WorkspaceMemberDetails,
    WorkspaceMemberRole,
    WorkspaceType,
)
from app.endpoints.deps import Auth, Session
from app.services.access_control import require_access
from app.services.workspace_service import workspace_service
from utils.images import compress_image
from utils.limits import WORKSPACE_NAME_MAX, WORKSPACE_NAME_MIN


class WorkspaceSetActive(BaseModel):
    workspace_id: uuid.UUID


class WorkspaceRoleUpdate(BaseModel):
    role: WorkspaceMemberRole


class WorkspacePurge(BaseModel):
    cards: bool = False
    usage: bool = False
    providers: bool = False


class WorkspaceActive(SQLModel):
    active: Workspace | None = None
    workspaces: list[Workspace] = Field(default_factory=list)


router = APIRouter(prefix="/workspaces", tags=["workspaces"])

LOGO_MIME = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp", "GIF": "image/gif"}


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
# list members of a workspace with their user details and role
async def read_workspace_members(
    workspace_id: uuid.UUID, auth: Auth, db: Session
) -> list[WorkspaceMemberDetails]:
    require_access(auth, str(workspace_id), "view-workspace")
    return await workspace_service.list_member_details(db, workspace_id)


@router.patch("/{workspace_id}/members/{user_id}")
# change a workspace member's role
async def update_workspace_member(
    workspace_id: uuid.UUID, user_id: str, payload: WorkspaceRoleUpdate, auth: Auth, db: Session
) -> WorkspaceMember:
    require_access(auth, str(workspace_id), "manage_members")
    return await workspace_service.set_member_role(db, workspace_id, user_id, payload.role)


@router.delete("/{workspace_id}/members/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
# remove a member from a workspace
async def remove_workspace_member(
    workspace_id: uuid.UUID, user_id: str, auth: Auth, db: Session
) -> None:
    require_access(auth, str(workspace_id), "manage_members")
    await workspace_service.remove_member(db, workspace_id, user_id)


@router.post("/{workspace_id}/leave", status_code=status.HTTP_204_NO_CONTENT)
# leave a workspace as the current user
async def leave_workspace(workspace_id: uuid.UUID, auth: Auth, db: Session) -> None:
    role = require_access(auth, str(workspace_id), "view-workspace")
    workspace = await workspace_service.get(db, workspace_id)
    if workspace.type == WorkspaceType.PERSONAL and role == WorkspaceMemberRole.OWNER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="owner cannot leave personal workspace",
        )
    await workspace_service.remove_member(db, workspace_id, auth.user_id)


@router.post("/{workspace_id}/purge", status_code=status.HTTP_204_NO_CONTENT)
# permanently delete selected data categories in a workspace
async def purge_workspace_data(
    workspace_id: uuid.UUID, payload: WorkspacePurge, auth: Auth, db: Session
) -> None:
    require_access(auth, str(workspace_id), "edit-workspace")
    if not payload.cards and not payload.usage and not payload.providers:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="select at least one category",
        )
    await workspace_service.purge(
        db,
        workspace_id,
        cards=payload.cards,
        usage=payload.usage,
        providers=payload.providers,
    )


@router.delete("/{workspace_id}", status_code=status.HTTP_204_NO_CONTENT)
# delete a workspace and all of its related data
async def delete_workspace(workspace_id: uuid.UUID, auth: Auth, db: Session) -> None:
    role = require_access(auth, str(workspace_id), "edit-workspace")
    workspace = await workspace_service.get(db, workspace_id)
    if workspace.type == WorkspaceType.PERSONAL and role == WorkspaceMemberRole.OWNER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="owner cannot delete personal workspace",
        )
    await workspace_service.delete(db, workspace_id)


@router.patch("/{workspace_id}")
# update workspace name and logo
async def update_workspace(
    workspace_id: uuid.UUID,
    auth: Auth,
    db: Session,
    name: str | None = Form(default=None, min_length=WORKSPACE_NAME_MIN, max_length=WORKSPACE_NAME_MAX),
    image: UploadFile | None = File(default=None),
) -> Workspace:
    require_access(auth, str(workspace_id), "edit-workspace")
    workspace = await workspace_service.get(db, workspace_id)
    changes: dict = {}
    if image is not None:
        raw = await image.read()
        if not raw or not (image.content_type or "").startswith("image/"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="logo must be an image")
        if len(raw) > 5 * 1024 * 1024:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="logo must be under 5MB")
        try:
            content = compress_image(raw, 200, 200, crop=True, output_format="JPEG")
            with Image.open(io.BytesIO(content)) as opened:
                content_type = LOGO_MIME.get(opened.format or "", "application/octet-stream")
        except Exception:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="logo is not a readable image")
        changes["logo_url"] = await workspace_service.upload_logo(workspace, content, content_type)
    if name is not None:
        changes["name"] = name
    if not changes:
        return workspace
    return await workspace_service.update(db, workspace, changes)
