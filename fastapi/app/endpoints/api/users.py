from fastapi import APIRouter, HTTPException, status

from app.endpoints.deps import Auth, Session
from app.core.schema import User
from app.services.user_service import user_service

router = APIRouter(prefix="/users", tags=["users"])


async def current_user(auth: Auth, db: Session) -> User:
    user = await user_service.find_by_clerk_id(db, auth.user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="user not provisioned")
    return user


@router.get("/me")
# get the current authenticated user
async def read_me(auth: Auth, db: Session) -> User:
    return await current_user(auth, db)


@router.patch("/me")
# update the current user's email and name
async def update_me(payload: User, auth: Auth, db: Session) -> User:
    user = await current_user(auth, db)
    return await user_service.update(db, user, {"email": str(payload.email), "name": payload.name})
