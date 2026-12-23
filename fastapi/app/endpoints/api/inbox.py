import uuid

from fastapi import APIRouter, HTTPException, Query, Response, status

from app.core.schema import InboxItem, InboxScope
from app.endpoints.deps import Auth, Session
from app.services.access_control import require_access
from app.services.inbox_service import inbox_service

router = APIRouter(prefix="/inbox", tags=["inbox"])


@router.get("")
# latest inbox items for the caller or a workspace
async def list_inbox(
    scope: InboxScope,
    auth: Auth,
    db: Session,
    response: Response,
    workspace_id: uuid.UUID | None = None,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> list[InboxItem]:
    if scope == InboxScope.USER:
        items = await inbox_service.list_user(db, auth.user_id, limit, offset)
    else:
        if workspace_id is None:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="workspace_id is required")
        require_access(auth, str(workspace_id), "view-workspace")
        items = await inbox_service.list_workspace(db, workspace_id, limit, offset)
    response.headers["Vary"] = "Authorization"
    response.headers["Cache-Control"] = "private, max-age=600"
    return items


@router.patch("/{inbox_id}/seen")
# mark one inbox item as seen
async def mark_inbox_seen(inbox_id: uuid.UUID, auth: Auth, db: Session) -> InboxItem:
    item = await inbox_service.get(db, inbox_id)
    if item.scope == InboxScope.USER:
        if item.user_id != auth.user_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="inbox item not found")
    else:
        if item.workspace_id is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="inbox item not found")
        require_access(auth, str(item.workspace_id), "view-workspace")
    return await inbox_service.mark_seen(db, item)
