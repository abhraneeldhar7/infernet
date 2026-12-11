"""endpoint level dependencies

three dependencies, one job each:

    get_verified_request  verifies the clerk token, returns the claims or raises 401
    current_user          the local user row, for endpoints that need it
    get_gateway_caller    api-key auth for the /v1 gateway

access decisions are not here. an endpoint reads the role from the claims and
asks app/services/access_control.check_access, so the rule lives in one place
and the endpoint says plainly what it needs.
"""
import uuid
from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Header, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import VerifiedRequest, get_verified_request
from app.core.secrets import card_keys
from app.services import card_service, provider_service, user_service


@dataclass
class CurrentUser:
    """the local user. the workspace and role come from the claims, not here."""

    user_id: uuid.UUID
    clerk_user_id: str


@dataclass
class GatewayCaller:
    card: dict
    provider: dict


async def require_auth(request: Request) -> VerifiedRequest:
    """the verified claims of a signed in user. raises 401 when absent."""
    verified = await get_verified_request(request)
    if verified is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="invalid or missing session token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return verified


async def get_current_user(
    auth: Annotated[VerifiedRequest, Depends(require_auth)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> CurrentUser:
    """resolves the local user row from the verified clerk id"""
    user = await user_service.find_by_clerk_id(db, auth.user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="user not provisioned")
    return CurrentUser(user_id=user["user_id"], clerk_user_id=auth.user_id)


Auth = Annotated[VerifiedRequest, Depends(require_auth)]
Session = Annotated[AsyncSession, Depends(get_db)]
User = Annotated[CurrentUser, Depends(get_current_user)]


async def get_gateway_caller(
    api_key: Annotated[str | None, Header(alias="api-key")] = None,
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
