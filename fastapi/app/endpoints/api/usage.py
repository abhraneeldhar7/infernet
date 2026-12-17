import uuid
from datetime import date

from fastapi import APIRouter, Query, Response

from app.endpoints.deps import Auth, Session
from app.core.schema import UsageLog
from app.services.access_control import require_access
from app.services.usage_service import usage_service

router = APIRouter(prefix="/usage", tags=["usage"])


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
    from_: date | None = Query(default=None, alias="from"),
    to: date | None = None,
) -> list[UsageLog]:
    require_access(auth, str(workspace_id), "view-usage")
    logs = await usage_service.logs(
        db, workspace_id, from_, to, card_id, provider_id, model_id
    )
    response.headers["Cache-Control"] = "public, max-age=60"
    response.headers["Vary"] = "Authorization"
    return logs
