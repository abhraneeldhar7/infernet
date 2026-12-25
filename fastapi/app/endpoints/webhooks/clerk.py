from fastapi import APIRouter, Depends, Header, HTTPException, Request, status

from app.core.clerk import WebhookError, verify_webhook
from app.core.database import get_db
from app.core.entity import WorkspaceMemberRole, WorkspaceType
from app.core.security import clerk_client
from app.services.user_service import user_service
from app.services.workspace_service import workspace_service

router = APIRouter(prefix="/clerk", tags=["webhooks"])


@router.post("")
# clerk user webhook: provisions users and workspaces on user.created, cleans up on user.deleted
async def clerk_webhook(
    request: Request,
    svix_id: str | None = Header(default=None),
    svix_timestamp: str | None = Header(default=None),
    svix_signature: str | None = Header(default=None),
    db=Depends(get_db),
) -> dict[str, bool]:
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
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="invalid webhook payload")

    if not isinstance(event, dict):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="invalid webhook payload")
    event_type = event.get("type")
    data = event.get("data")
    if not isinstance(data, dict):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="missing webhook data")

    if event_type == "user.created":
        user_id = data.get("id")
        if not user_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="missing user id")
        emails = data.get("email_addresses") or []
        email = emails[0].get("email_address") if emails and isinstance(emails[0], dict) else None
        if not email:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="missing email address")
        try:
            clerk_user = await clerk_client.users.get_async(user_id=user_id)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY, detail="could not fetch clerk user"
            ) from exc
        if not clerk_user:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="clerk user not found")

        first_name = data.get("first_name") or ""
        last_name = data.get("last_name") or ""
        name = f"{first_name} {last_name}".strip()
        user = await user_service.create(db, user_id, email, name, data.get("image_url"))
        workspace_name = f"{first_name}'s Workspace" if first_name else "Personal"
        workspace = await workspace_service.create(db, name=workspace_name, type=WorkspaceType.PERSONAL)
        await workspace_service.add_member(
            db, workspace.workspace_id, user.user_id, WorkspaceMemberRole.OWNER
        )

    elif event_type == "user.deleted":
        user_id = data.get("id")
        if not user_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="missing user id")
        try:
            user = await user_service.get(db, user_id)
            if user is not None:
                for workspace in await workspace_service.list_for_user(db, user.user_id):
                    members = await workspace_service.list_members(db, workspace.workspace_id)
                    if any(member.user_id != user.user_id for member in members):
                        await workspace_service.remove_member(db, workspace.workspace_id, user.user_id)
                    else:
                        await workspace_service.delete(db, workspace.workspace_id)
                await user_service.delete_by_id(db, user_id)
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="failed to delete user"
            ) from exc

    return {"received": True}
