"""endpoint level auth and access checks

token verification lives in app/core/security.py, access rules live here so
every router gets the same answer, business logic stays in app/services.
"""
import asyncio
import logging
import uuid
from dataclasses import dataclass

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clerk import ClerkError, patch_user_metadata
from app.core.database import get_db
from app.core.security import AuthError, verify_session_token
from app.core.secrets import card_keys
from app.services import card_service, provider_service, user_service, workspace_service
logger = logging.getLogger(__name__)


@dataclass
class CurrentUser:
    user_id: uuid.UUID
    clerk_user_id: str
    workspace_id: uuid.UUID


@dataclass
class GatewayCaller:
    card: dict
    provider: dict


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


async def get_current_user(
    authorization: str | None = Header(default=None),
    db: AsyncSession = Depends(get_db),
) -> CurrentUser:
    """verifies the clerk session token, then resolves the local user and workspace"""
    try:
        claims = verify_session_token(authorization)
    except AuthError as exc:
        raise _unauthorized("invalid or missing session token") from exc

    clerk_user_id = str(claims["sub"])
    user = await user_service.find_by_clerk_id(db, clerk_user_id)
    if user is None:
        raise _unauthorized("user not provisioned, sign in again")

    workspace = await workspace_service.primary_for_owner(db, user["user_id"])
    if workspace is None:
        raise _unauthorized("workspace not provisioned, sign in again")

    remember_workspace_claim(claims, clerk_user_id, workspace["workspace_id"])

    return CurrentUser(
        user_id=user["user_id"],
        clerk_user_id=clerk_user_id,
        workspace_id=workspace["workspace_id"],
    )


def remember_workspace_claim(claims: dict, clerk_user_id: str, workspace_id: uuid.UUID) -> None:
    """workspace_id belongs in the clerk session claims. the webhook and the
    first sign in both write it. if the incoming token predates that write, push
    it once more in the background so the next refreshed token carries it."""
    if str(claims.get("workspace_id") or "") == str(workspace_id):
        return
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return
    loop.create_task(_sync_workspace_claim(clerk_user_id, workspace_id))


async def _sync_workspace_claim(clerk_user_id: str, workspace_id: uuid.UUID) -> None:
    try:
        await patch_user_metadata(clerk_user_id, {"workspace_id": str(workspace_id)})
    except ClerkError as exc:
        logger.warning("workspace claim sync failed: %s", exc)


async def require_workspace(
    workspace_id: uuid.UUID,
    current_user: CurrentUser = Depends(get_current_user),
) -> uuid.UUID:
    """the workspace in the path must be the caller's own"""
    if workspace_id != current_user.workspace_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="workspace access denied")
    return workspace_id


async def get_gateway_caller(
    api_key: str | None = Header(default=None, alias="api-key"),
    db: AsyncSession = Depends(get_db),
) -> GatewayCaller:
    """app facing auth. the header is api-key, never a user session token."""
    if not api_key:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="missing api-key header")

    key_hash = card_keys().hash(api_key)
    card = await card_service.find_active_card(db, key_hash)
    if card is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="unknown or paused api-key")

    provider = await provider_service.get_owned(db, card["workspace_id"], card["provider_id"])
    if provider is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="card provider missing")

    return GatewayCaller(card=card, provider=provider)
