import io

from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile, status
from PIL import Image
from pydantic import BaseModel

from app.core.clerk import ClerkError, patch_user_metadata
from app.core.security import Membership
from app.endpoints.deps import Auth, Session
from app.core.schema import User
from app.repositories.base import workspace_member_repository
from app.services.errors import NotFound
from app.services.user_service import user_service
from utils.images import compress_image
from utils.limits import USER_NAME_MAX, USER_NAME_MIN

router = APIRouter(prefix="/users", tags=["users"])

AVATAR_MIME = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp", "GIF": "image/gif"}


class MeResponse(BaseModel):
    user: User
    membership: list[Membership]


async def current_user(auth: Auth, db: Session) -> User:
    user = await user_service.get(db, auth.user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="user not provisioned")
    return user


@router.get("/me")
# get the current authenticated user with the workspace membership claims
async def read_me(auth: Auth, db: Session) -> MeResponse:
    user = await current_user(auth, db)
    return MeResponse(user=user, membership=auth.membership)


@router.get("/{user_id}")
# get a single user that shares at least one workspace with the caller
async def read_user(user_id: str, auth: Auth, db: Session, response: Response) -> User:
    user = await user_service.get(db, user_id)
    if user is None:
        raise NotFound("user not found")
    if user_id != auth.user_id:
        memberships = await workspace_member_repository.list(db, user_id=user_id)
        workspace_ids = set(auth.workspace_ids())
        if not any(str(member.workspace_id) in workspace_ids for member in memberships):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="user not accessible")
    response.headers["Cache-Control"] = "public, max-age=60"
    response.headers["Vary"] = "Authorization"
    return user


@router.patch("/me")
# update the current user's name and avatar (email changes must go through Clerk)
async def update_me(
    auth: Auth,
    db: Session,
    name: str | None = Form(default=None, min_length=USER_NAME_MIN, max_length=USER_NAME_MAX),
    image: UploadFile | None = File(default=None),
) -> User:
    user = await current_user(auth, db)
    changes: dict = {}
    if image is not None:
        raw = await image.read()
        if not raw or not (image.content_type or "").startswith("image/"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="avatar must be an image")
        if len(raw) > 5 * 1024 * 1024:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="avatar must be under 5MB")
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


@router.post("/me/onboarding", status_code=status.HTTP_204_NO_CONTENT)
# mark onboarding complete in clerk metadata so the session claim flips
async def complete_onboarding(auth: Auth) -> None:
    try:
        await patch_user_metadata(auth.user_id, {"isOnboardingComplete": True})
    except ClerkError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))
