import io
import uuid

from fastapi import APIRouter, Body, File, Form, HTTPException, Query, UploadFile, status
from PIL import Image
from pydantic import BaseModel

from app.core.entity import User, Workspace, WorkspaceMember, WorkspaceMemberRole, WorkspaceType
from app.endpoints.deps import Auth, Session
from app.services.access_control import require_access
from app.services.user_service import user_service
from app.services.workspace_service import WorkspaceMemberResponse, workspace_service
from utils.images import compress_image
from utils.limits import WORKSPACE_NAME_MAX, WORKSPACE_NAME_MIN


router = APIRouter(prefix="/workspaces", tags=["workspaces"])

@router.put("/active")
# remember the workspace the user switched to
async def set_active(
    auth: Auth, workspace_id: uuid.UUID = Body(...)
) -> None:
    await workspace_service.set_last_workspace_id(auth.user_id, str(workspace_id))


@router.get("/{workspace_id}/members")
# list members of a workspace with their user details and role
async def read_workspace_members(
    workspace_id: uuid.UUID, auth: Auth, db: Session
) -> list[WorkspaceMemberResponse]:
    require_access(auth, str(workspace_id), "view-workspace")
    return await workspace_service.list_member_details(db, workspace_id)


@router.get("/{workspace_id}/members/search")
# search users by name or email to add to a workspace
async def search_workspace_members(
    workspace_id: uuid.UUID, auth: Auth, db: Session, q: str = Query(min_length=2)
) -> list[User]:
    require_access(auth, str(workspace_id), "manage-members")
    return await user_service.search(db, q)


class AddWorkspaceMemberRequest(BaseModel):
    user_id: str
    role: WorkspaceMemberRole = WorkspaceMemberRole.MEMBER


@router.post("/{workspace_id}/members")
# add a user to a workspace with a role
async def add_workspace_member(
    workspace_id: uuid.UUID,
    payload: AddWorkspaceMemberRequest,
    auth: Auth,
    db: Session,
) -> WorkspaceMemberResponse:
    require_access(auth, str(workspace_id), "manage-members")
    user = await user_service.get(db, payload.user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="user not found")
    member = await workspace_service.add_member(
        db, workspace_id, payload.user_id, payload.role, actor_id=auth.user_id
    )
    return WorkspaceMemberResponse(**member.model_dump(), user=user)


@router.patch("/{workspace_id}/members/{user_id}")
# change a workspace member's role
async def update_workspace_member(
    workspace_id: uuid.UUID,
    user_id: str,
    auth: Auth,
    db: Session,
    role: WorkspaceMemberRole = Body(...),
) -> WorkspaceMember:
    require_access(auth, str(workspace_id), "manage-members")
    return await workspace_service.set_member_role(
        db, workspace_id, user_id, role, actor_id=auth.user_id
    )


@router.delete("/{workspace_id}/members/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
# remove a member from a workspace
async def remove_workspace_member(
    workspace_id: uuid.UUID, user_id: str, auth: Auth, db: Session
) -> None:
    require_access(auth, str(workspace_id), "manage-members")
    await workspace_service.remove_member(db, workspace_id, user_id, actor_id=auth.user_id)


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
    await workspace_service.remove_member(db, workspace_id, auth.user_id, actor_id=auth.user_id)


class WorkspacePurgeRequest(BaseModel):
    cards: bool = False
    usage: bool = False
    providers: bool = False


@router.post("/{workspace_id}/purge", status_code=status.HTTP_204_NO_CONTENT)
# permanently delete selected data categories in a workspace
async def purge_workspace_data(
    workspace_id: uuid.UUID, payload: WorkspacePurgeRequest, auth: Auth, db: Session
) -> None:
    require_access(auth, str(workspace_id), "burn-data")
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
    role = require_access(auth, str(workspace_id), "delete-workspace")
    workspace = await workspace_service.get(db, workspace_id)
    if workspace.type == WorkspaceType.PERSONAL and role == WorkspaceMemberRole.OWNER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="owner cannot delete personal workspace",
        )
    await workspace_service.delete(db, workspace_id, actor_id=auth.user_id)


@router.patch("/{workspace_id}")
# update workspace name and logo
async def update_workspace(
    workspace_id: uuid.UUID,
    auth: Auth,
    db: Session,
    name: str | None = Form(default=None, min_length=WORKSPACE_NAME_MIN, max_length=WORKSPACE_NAME_MAX),
    image: UploadFile | None = File(default=None),
) -> Workspace:
    LOGO_MIME = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp", "GIF": "image/gif"}
    
    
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
    return await workspace_service.update(db, workspace, changes, actor_id=auth.user_id)
