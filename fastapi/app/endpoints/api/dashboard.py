import uuid

from fastapi import APIRouter, Response
from pydantic import BaseModel

from app.core.schema import InboxItem, UsageLog
from app.endpoints.deps import Auth, Session
from app.services.access_control import require_access
from app.services.inbox_service import inbox_service
from app.services.usage_service import usage_service

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

RECENT_REQUESTS_LIMIT = 120
RECENT_INBOX_LIMIT = 4


class DashboardRecent(BaseModel):
    requests: list[UsageLog]
    inbox: list[InboxItem]


@router.get("/recent")
# independent of usage date range: latest requests plus latest inbox items
async def recent_dashboard(
    workspace_id: uuid.UUID,
    auth: Auth,
    db: Session,
    response: Response,
) -> DashboardRecent:
    require_access(auth, str(workspace_id), "view-usage")
    requests = await usage_service.logs(db, workspace_id, limit=RECENT_REQUESTS_LIMIT)
    user_items = await inbox_service.list_user(db, auth.user_id, RECENT_INBOX_LIMIT)
    workspace_items = await inbox_service.list_workspace(db, workspace_id, RECENT_INBOX_LIMIT)
    inbox = sorted(
        [*user_items, *workspace_items],
        key=lambda item: item.created_at,
        reverse=True,
    )[:RECENT_INBOX_LIMIT]
    response.headers["Vary"] = "Authorization"
    response.headers["Cache-Control"] = "private, max-age=60"
    return DashboardRecent(requests=requests, inbox=inbox)
