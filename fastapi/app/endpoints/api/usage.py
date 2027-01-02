import uuid
from datetime import date, datetime, time, timedelta, timezone

from fastapi import APIRouter, Query, Response

from app.core.entity import UsageStatus
from app.endpoints.deps import Auth, Session
from app.core.access_control import require_access
from app.services.card_service import card_service
from app.services.usage_service import (
    CardUsageResponse,
    UsageLogPageResponse,
    usage_service,
)

router = APIRouter(prefix="/usage", tags=["usage"])


def _parse_datetime(value: str) -> datetime:
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)
    return parsed


def _parse_from(value: str | None) -> datetime | None:
    if value is None:
        return None
    if "T" in value:
        return _parse_datetime(value)
    d = date.fromisoformat(value)
    return datetime.combine(d, time.min, tzinfo=timezone.utc)


def _parse_to(value: str | None) -> datetime | None:
    if value is None:
        return None
    if "T" in value:
        return _parse_datetime(value)
    d = date.fromisoformat(value)
    return datetime.combine(d + timedelta(days=1), time.min, tzinfo=timezone.utc)


@router.get("/logs")
# usage logs for a workspace, filterable and paginated
async def usage_logs(
    workspace_id: uuid.UUID,
    auth: Auth,
    db: Session,
    response: Response,
    card_id: list[uuid.UUID] | None = Query(default=None),
    provider_id: list[uuid.UUID] | None = Query(default=None),
    model_id: list[uuid.UUID] | None = Query(default=None),
    status: list[UsageStatus] | None = Query(default=None),
    from_: str | None = Query(default=None, alias="from"),
    to: str | None = None,
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
) -> UsageLogPageResponse:
    require_access(auth, str(workspace_id), "view-usage")
    since = _parse_from(from_)
    until = _parse_to(to)
    page = await usage_service.logs(
        db,
        workspace_id,
        since,
        until,
        card_id,
        provider_id,
        model_id,
        status,
        limit,
        offset,
    )
    response.headers["Vary"] = "Authorization"
    response.headers["Cache-Control"] = "private, max-age=60"
    return page


@router.get("/card/{card_id}")
# total tokens used by a card in its current limit window
async def card_usage(
    card_id: uuid.UUID,
    auth: Auth,
    db: Session,
) -> CardUsageResponse:
    card = await card_service.get_by_id(db, card_id)
    require_access(auth, str(card.workspace_id), "view-usage")
    return await usage_service.card_usage(db, card)
