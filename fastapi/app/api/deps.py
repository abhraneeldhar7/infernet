"""endpoint level auth and access checks

token verification lives in app/core/security.py, access rules live here so
every router gets the same answer, business logic stays in app/services.

the workspace role comes from the verified membership claim, so no endpoint
needs a database read to know what the caller may do.
"""
import uuid
from dataclasses import dataclass

from fastapi import Depends, Header, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import VerifiedRequest, get_verified_request
from app.core.secrets import card_keys
from app.shared.permissions import Action, can
from app.services import card_service, provider_service, user_service


@dataclass
class CurrentUser:
    user_id: uuid.UUID
    clerk_user_id: str
    workspace_id: uuid.UUID
    role: str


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


async def get_verified(
    request: Request,
) -> VerifiedRequest:
    """the raw verified claims, for endpoints that resolve the workspace themselves"""
    verified = await get_verified_request(request)
    if verified is None:
        raise _unauthorized("invalid or missing session token")
    return verified


async def get_current_user(
    verified: VerifiedRequest = Depends(get_verified),
    db: AsyncSession = Depends(get_db),
) -> CurrentUser:
    """resolves the local user row and the workspace this request defaults to"""
    user = await user_service.find_by_clerk_id(db, verified.user_id)
    if user is None:
        raise _unauthorized("user not provisioned, sign in again")

    workspace_id = verified.primary_workspace_id()
    if workspace_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="no workspace available",
        )

    role = verified.role_in(workspace_id)
    if role is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="workspace access denied",
        )

    return CurrentUser(
        user_id=user["user_id"],
        clerk_user_id=verified.user_id,
        workspace_id=uuid.UUID(workspace_id),
        role=role,
    )


async def require_workspace(
    workspace_id: uuid.UUID,
    verified: VerifiedRequest = Depends(get_verified),
) -> uuid.UUID:
    """the workspace in the path must be one of the caller's memberships"""
    if verified.role_in(str(workspace_id)) is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="workspace access denied")
    return workspace_id


def require(action: Action):
    """builds a dependency that checks the caller's role for one action"""

    async def dependency(
        workspace_id: uuid.UUID = Depends(require_workspace),
        verified: VerifiedRequest = Depends(get_verified),
    ) -> uuid.UUID:
        role = verified.role_in(str(workspace_id))
        if not can(role, action):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"role {role} cannot {action}",
            )
        return workspace_id

    return dependency


require_view = require("view")
require_write = require("create")
require_edit = require("edit")
require_delete = require("delete")
require_manage_members = require("manage_members")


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
