import io

from fastapi import APIRouter, File, Form, HTTPException, Query, Request, UploadFile, status
from PIL import Image
from pydantic import BaseModel

from app.core.clerk import ClerkError, update_session_claim
from app.endpoints.deps import Auth, Session
from app.core.entity import ClerkMembership, User, Workspace
from app.core.access_control import require_access
from app.services.user_service import user_service
from app.services.workspace_service import workspace_service
from utils.helpers import limiter, read_upload_limited
from utils.images import compress_image
from utils.limits import AVATAR_MAX_BYTES, AUTH_RATE_LIMIT, UPLOAD_RATE_LIMIT, USER_NAME_MAX, USER_NAME_MIN

router = APIRouter(prefix="/users", tags=["users"])

AVATAR_MIME = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp", "GIF": "image/gif"}


class UserBootstrapResponse(BaseModel):
    user: User
    membership: list[ClerkMembership]
    available_workspaces: list[Workspace]
    active_workspace: Workspace | None = None


class UserMeResponse(BaseModel):
    user: User
    membership: list[ClerkMembership]


async def current_user(auth: Auth, db: Session) -> User:
    user = await user_service.get(db, auth.user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="user not provisioned")
    return user


@router.get("/me")
@limiter.limit(AUTH_RATE_LIMIT)
# get the current authenticated user with the workspace membership claims
async def read_me(request: Request, auth: Auth, db: Session) -> UserMeResponse:
    user = await current_user(auth, db)
    return UserMeResponse(user=user, membership=auth.membership)


@router.get("/search")
# search users by name or email
async def search_users(auth: Auth, db: Session, q: str = Query(min_length=2)) -> list[User]:
    return await user_service.search(db, q)


@router.patch("/me")
@limiter.limit(UPLOAD_RATE_LIMIT)
# update the current user's name and avatar (email changes must go through Clerk)
async def update_me(
    request: Request,
    auth: Auth,
    db: Session,
    name: str | None = Form(default=None, min_length=USER_NAME_MIN, max_length=USER_NAME_MAX),
    image: UploadFile | None = File(default=None),
) -> User:
    user = await current_user(auth, db)
    changes: dict = {}
    if image is not None:
        raw = await read_upload_limited(image, AVATAR_MAX_BYTES)
        if not raw or not (image.content_type or "").startswith("image/"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="avatar must be an image")
        try:
            content = compress_image(raw, 200, 200, crop=True, output_format="JPEG")
            with Image.open(io.BytesIO(content)) as opened:
                content_type = AVATAR_MIME.get(opened.format or "", "application/octet-stream")
        except Exception:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="avatar is not a readable image")
        changes["avatar_url"] = await user_service.upload_avatar(user, content, content_type)
    if name is not None:
        changes["name"] = name
    if not changes:
        return user
    return await user_service.update(db, user, changes)


@router.post("/onboarding", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit(AUTH_RATE_LIMIT)
# mark onboarding complete in clerk metadata so the session claim flips
async def complete_onboarding(request: Request, auth: Auth) -> None:
    if auth.isOnboardingComplete:
        return
    try:
        await update_session_claim(auth.user_id, is_onboarding_complete=True)
    except ClerkError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail="could not update onboarding state"
        ) from exc


@router.get("/bootstrap")
@limiter.limit(AUTH_RATE_LIMIT)
# authenticated app shell: current user, available workspaces and active workspace
async def read_bootstrap(request: Request, auth: Auth, db: Session) -> UserBootstrapResponse:
    user = await user_service.get(db, auth.user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="user not provisioned"
        )
    available_workspaces = await workspace_service.list_by_ids(db, auth.workspace_ids())
    last_workspace_id = await workspace_service.get_last_workspace_id(auth.user_id)
    active_workspace = next(
        (item for item in available_workspaces if str(item.workspace_id) == last_workspace_id),
        None,
    )
    active_workspace = active_workspace or (
        available_workspaces[0] if available_workspaces else None
    )
    if active_workspace is not None:
        require_access(auth, str(active_workspace.workspace_id), "view-workspace")
        if str(active_workspace.workspace_id) != last_workspace_id:
            await workspace_service.set_last_workspace_id(
                auth.user_id, str(active_workspace.workspace_id)
            )
    return UserBootstrapResponse(
        user=user,
        membership=auth.membership,
        available_workspaces=available_workspaces,
        active_workspace=active_workspace,
    )
