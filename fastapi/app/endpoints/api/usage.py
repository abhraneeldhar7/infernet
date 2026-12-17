import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Response
from pydantic import BaseModel

from app.endpoints.deps import Auth, Session
from app.core.schema import UsageLog
from app.services.access_control import require_access
from app.services.usage_service import usage_service

router = APIRouter(tags=["usage"])

UsageRange = Literal["1h", "today", "day", "month", "7d", "30d", "all", "custom"]

RangeQuery = Annotated[UsageRange, Query()]


class UsageSummary(BaseModel):
    workspace_id: uuid.UUID
    card_id: uuid.UUID | None
    provider_id: uuid.UUID | None
    range: UsageRange
    since: datetime | None
    cost_usd: Decimal
    total_tokens: int
    input_tokens: int
    output_tokens: int
    cached_input_tokens: int
    reasoning_tokens: int
    requests: int


class UsagePoint(BaseModel):
    bucket: datetime
    total_tokens: int
    cost_usd: Decimal
    requests: int


def _window(
    range_name: UsageRange,
    start: datetime | None,
    end: datetime | None,
) -> tuple[UsageRange, datetime | None, datetime | None]:
    if range_name == "custom" or start is not None or end is not None:
        if start is None or end is None:
            raise HTTPException(status_code=422, detail="from and to must be provided together")
        if start > end:
            raise HTTPException(status_code=422, detail="from must be before to")
        return "custom", start, end
    return range_name, None, None


@router.get("/usage")
# workspace-level usage summary, filterable by card and provider
async def usage_summary(
    workspace_id: uuid.UUID,
    auth: Auth,
    db: Session,
    response: Response,
    card_id: uuid.UUID | None = None,
    provider_id: uuid.UUID | None = None,
    range: RangeQuery = "today",
    from_: datetime | None = Query(default=None, alias="from"),
    to: datetime | None = None,
) -> UsageSummary:
    require_access(auth, str(workspace_id), "view-usage")
    range_name, start, end = _window(range, from_, to)
    summary = await usage_service.summary(db, workspace_id, range_name, card_id, provider_id, start, end)
    response.headers["Cache-Control"] = "private, max-age=600"
    return UsageSummary(workspace_id=workspace_id, card_id=card_id, provider_id=provider_id, **summary)


@router.get("/usage/series")
# usage totals bucketed over time for charts
async def usage_series(
    workspace_id: uuid.UUID,
    auth: Auth,
    db: Session,
    response: Response,
    card_id: uuid.UUID | None = None,
    provider_id: uuid.UUID | None = None,
    range: RangeQuery = "today",
    from_: datetime | None = Query(default=None, alias="from"),
    to: datetime | None = None,
) -> list[UsagePoint]:
    require_access(auth, str(workspace_id), "view-usage")
    range_name, start, end = _window(range, from_, to)
    points = await usage_service.series(db, workspace_id, range_name, card_id, provider_id, start, end)
    response.headers["Cache-Control"] = "private, max-age=600"
    return [UsagePoint(**point) for point in points]


@router.get("/logs")
# paginated usage logs for a workspace, filterable by card and provider
async def usage_logs(
    workspace_id: uuid.UUID,
    auth: Auth,
    db: Session,
    card_id: uuid.UUID | None = None,
    provider_id: uuid.UUID | None = None,
    range: RangeQuery = "today",
    from_: datetime | None = Query(default=None, alias="from"),
    to: datetime | None = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[UsageLog]:
    require_access(auth, str(workspace_id), "view-usage")
    range_name, start, end = _window(range, from_, to)
    return await usage_service.logs(db, workspace_id, range_name, card_id, provider_id, limit, start, end)
