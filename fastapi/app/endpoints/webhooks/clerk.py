from fastapi import APIRouter, Depends, Header, HTTPException, Request, status

from app.core.clerk import WebhookError, verify_webhook
from app.core.database import get_db
from app.core.schema import WorkspaceMemberRole
from app.core.security import clerk_client
from app.services.user_service import user_service
from app.services.workspace_service import workspace_service

router = APIRouter(prefix="/clerk", tags=["webhooks"])


@router.post("", status_code=status.HTTP_204_NO_CONTENT)
# clerk user webhook: provisions users and workspaces on user.created, cleans up on user.deleted
async def clerk_webhook(
    request: Request,
    svix_id: str | None = Header(default=None),
    svix_timestamp: str | None = Header(default=None),
    svix_signature: str | None = Header(default=None),
    db=Depends(get_db),
) -> None:
    try:
        event = verify_webhook(
            await request.body(),
            {
                "svix-id": svix_id or "",
                "svix-timestamp": svix_timestamp or "",
                "svix-signature": svix_signature or "",
            },
        )
    except WebhookError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid webhook signature")

    data = event["data"]

    if event["type"] == "user.created":
        user_id = data["id"]
        try:
            clerk_user = await clerk_client.users.get_async(user_id=user_id)
        except Exception:
            return
        if not clerk_user:
            return
        first_name = data.get("first_name") or ""
        last_name = data.get("last_name") or ""
        name = f"{first_name} {last_name}".strip()
        user = await user_service.create(
            db, user_id, data["email_addresses"][0]["email_address"], name, data.get("image_url")
        )
        workspace_name = f"{first_name}'s Workspace" if first_name else "Personal"
        workspace = await workspace_service.create(db, name=workspace_name)
        await workspace_service.add_member(
            db, workspace.workspace_id, user.user_id, WorkspaceMemberRole.OWNER
        )

    elif event["type"] == "user.deleted":
        try:
            user = await user_service.get(db, data["id"])
            if user is not None:
                for workspace in await workspace_service.list_for_user(db, user.user_id):
                    other_members = [
                        member
                        for member in await workspace_service.list_members(db, workspace.workspace_id)
                        if member.user_id != user.user_id
                    ]
                    if other_members:
                        await workspace_service.remove_member(db, workspace.workspace_id, user.user_id)
                    else:
                        await workspace_service.delete(db, workspace.workspace_id)
                await user_service.delete_by_id(db, data["id"])
        except Exception:
            await db.rollback()
            return
