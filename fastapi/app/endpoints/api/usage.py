import uuid
from datetime import date, datetime, time, timedelta, timezone

from fastapi import APIRouter, Query, Response

from app.endpoints.deps import Auth, Session
from app.core.schema import UsageLog
from app.services.access_control import require_access
from app.services.usage_service import usage_service

router = APIRouter(prefix="/usage", tags=["usage"])


def _parse_from(value: str | None) -> datetime | None:
    if value is None:
        return None
    if "T" in value:
        return datetime.fromisoformat(value)
    d = date.fromisoformat(value)
    return datetime.combine(d, time.min, tzinfo=timezone.utc)


def _parse_to(value: str | None) -> datetime | None:
    if value is None:
        return None
    if "T" in value:
        return datetime.fromisoformat(value)
    d = date.fromisoformat(value)
    return datetime.combine(d + timedelta(days=1), time.min, tzinfo=timezone.utc) - timedelta(microseconds=1)


@router.get("/logs")
# usage logs for a workspace, filterable by card, provider, model and date range
async def usage_logs(
    workspace_id: uuid.UUID,
    auth: Auth,
    db: Session,
    response: Response,
    card_id: uuid.UUID | None = None,
    provider_id: uuid.UUID | None = None,
    model_id: str | None = None,
    from_: str | None = Query(default=None, alias="from"),
    to: str | None = None,
) -> list[UsageLog]:
    require_access(auth, str(workspace_id), "view-usage")
    since = _parse_from(from_)
    until = _parse_to(to)
    logs = await usage_service.logs(
        db, workspace_id, since, until, card_id, provider_id, model_id
    )
    response.headers["Vary"] = "Authorization"
    response.headers["Cache-Control"] = "private, max-age=60"
    return logs
