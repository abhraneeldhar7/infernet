from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, EmailStr

from app.core.clerk import ClerkError, patch_user_metadata
from app.core.security import Membership
from app.endpoints.deps import Auth, Session
from app.core.schema import User
from app.services.user_service import user_service

router = APIRouter(prefix="/users", tags=["users"])


class MeResponse(BaseModel):
    user: User
    membership: list[Membership]


class UpdateUserInput(BaseModel):
    name: str | None = None


async def current_user(auth: Auth, db: Session) -> User:
    user = await user_service.find_by_id(db, auth.user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="user not provisioned")
    return user


@router.get("/me")
# get the current authenticated user with the workspace membership claims
async def read_me(auth: Auth, db: Session) -> MeResponse:
    user = await current_user(auth, db)
    return MeResponse(user=user, membership=auth.membership)


@router.patch("/me")
# update the current user's name (email changes must go through Clerk)
async def update_me(payload: UpdateUserInput, auth: Auth, db: Session) -> User:
    user = await current_user(auth, db)
    return await user_service.update(db, user, {"name": payload.name})


@router.post("/me/onboarding", status_code=status.HTTP_204_NO_CONTENT)
# mark onboarding complete in clerk metadata so the session claim flips
async def complete_onboarding(auth: Auth) -> None:
    try:
        await patch_user_metadata(auth.user_id, {"isOnboardingComplete": True})
    except ClerkError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))
