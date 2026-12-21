from dataclasses import dataclass
from typing import TYPE_CHECKING, Annotated

from fastapi import Depends, Header, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crypto import card_keys
from app.core.database import get_db
from app.core.redis import get_redis_client
from app.core.security import VerifiedRequest, get_verified_request
from app.core.schema import Card, UserProvider
from app.services.card_service import card_service
from app.services.provider_service import provider_service

if TYPE_CHECKING:
    from app.core.redis import RedisClient


@dataclass
class GatewayCaller:
    card: Card
    provider: UserProvider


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


Auth = Annotated[VerifiedRequest, Depends(require_auth)]
Session = Annotated[AsyncSession, Depends(get_db)]
Redis = Annotated["RedisClient", Depends(get_redis_client)]


async def get_gateway_caller(
    api_key: Annotated[str | None, Header(alias="api-key")] = None,
    db: AsyncSession = Depends(get_db),
) -> GatewayCaller:
    """app facing auth. the header is api-key, never a user session token."""
    if not api_key:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="missing api-key header")

    card = await card_service.get_card_by_key(db, card_keys().hash(api_key))
    if card is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="unknown or paused api-key")
    if not card.inference:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="card has no models configured")

    provider = await provider_service.get(db, card.inference[0].provider_id)
    if provider is None or provider.workspace_id != card.workspace_id:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="card provider missing")

    return GatewayCaller(card=card, provider=provider)
