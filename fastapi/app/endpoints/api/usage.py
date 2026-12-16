import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Response
from pydantic import BaseModel

from app.endpoints.deps import Auth, Session
from app.core.schema import UsageLog
from app.services.access_control import require_access
from app.services.usage_service import usage_service

router = APIRouter(tags=["usage"])

UsageRange = Literal["1h", "today", "day", "month", "7d", "30d"]

RangeQuery = Annotated[UsageRange, Query()]


class UsageSummary(BaseModel):
    workspace_id: uuid.UUID
    card_id: uuid.UUID | None
    provider_id: uuid.UUID | None
    range: UsageRange
    since: datetime
    cost_usd: Decimal
    total_tokens: int
    input_tokens: int
    output_tokens: int
    cached_input_tokens: int
    reasoning_tokens: int
    requests: int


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
) -> UsageSummary:
    require_access(auth, str(workspace_id), "view-usage")
    summary = await usage_service.summary(db, workspace_id, range, card_id, provider_id)
    response.headers["Cache-Control"] = "private, max-age=600"
    return UsageSummary(workspace_id=workspace_id, card_id=card_id, provider_id=provider_id, **summary)


@router.get("/logs")
# paginated usage logs for a workspace, filterable by card and provider
async def usage_logs(
    workspace_id: uuid.UUID,
    auth: Auth,
    db: Session,
    card_id: uuid.UUID | None = None,
    provider_id: uuid.UUID | None = None,
    range: RangeQuery = "today",
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[UsageLog]:
    require_access(auth, str(workspace_id), "view-usage")
    return await usage_service.logs(db, workspace_id, range, card_id, provider_id, limit)
