"""clerk webhook handling, the only writer of users on sign up and delete"""
from sqlalchemy.ext.asyncio import AsyncSession

from app.services import user_service, workspace_service


def _email(data: dict) -> str:
    addresses = data.get("email_addresses") or []
    for address in addresses:
        if address.get("id") == data.get("primary_email_address_id"):
            return address.get("email_address") or ""
    return addresses[0].get("email_address") if addresses else ""


def _name(data: dict) -> str | None:
    full = " ".join(filter(None, [data.get("first_name"), data.get("last_name")])).strip()
    return full or None


async def handle_user_created(db: AsyncSession, data: dict) -> dict:
    """user plus workspace in one go, so every later request has both"""
    user = await user_service.ensure(db, data["id"], _email(data), _name(data))
    workspace = await workspace_service.ensure_primary(db, user["user_id"])
    return {"user_id": str(user["user_id"]), "workspace_id": str(workspace["workspace_id"])}


async def handle_user_deleted(db: AsyncSession, data: dict) -> dict:
    """removing the user cascades to workspaces, providers, models and cards"""
    removed = await user_service.delete_by_clerk_id(db, data["id"])
    return {"deleted": removed}


HANDLERS = {
    "user.created": handle_user_created,
    "user.deleted": handle_user_deleted,
}
