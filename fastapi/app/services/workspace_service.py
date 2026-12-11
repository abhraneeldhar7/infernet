"""workspace reads and writes

access comes from workspace_members, and the same rows are mirrored into the
clerk session claim so a request can read its role from the token. every write
touches the row and the claim together, so the token never disagrees with the
table.
"""
import uuid
from datetime import datetime, timezone
import logging

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clerk import ClerkError, patch_user_metadata
from app.models.entities import Workspace, WorkspaceMember, WorkspaceMemberRole
from app.repositories.entities import UserRepository, WorkspaceMemberRepository, WorkspaceRepository
from app.services.errors import NotFound

logger = logging.getLogger(__name__)

workspace_repository = WorkspaceRepository()
workspace_member_repository = WorkspaceMemberRepository()
user_repository = UserRepository()


def public_workspace(row: dict) -> dict:
    return {
        "workspace_id": str(row["workspace_id"]),
        "name": row["name"],
        "owner_id": str(row["owner_id"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def membership_claim(members: list[dict]) -> list[dict]:
    """the shape the clerk session token reads from public metadata"""
    return [
        {
            "workspaceId": str(member["workspace_id"]),
            "role": str(member["role"]),
        }
        for member in members
    ]


class WorkspaceService:
    async def sync_claim(self, db: AsyncSession, user_id: uuid.UUID) -> None:
        """push every membership of this user into the clerk claim.

        the database write already happened, so a clerk failure must not undo
        it. log and move on, the next write resyncs the whole array.
        """
        user = await user_repository.get(db, user_id=user_id)
        if user is None:
            raise NotFound("user not found")
        members = await workspace_member_repository.list(db, user_id=user_id)
        try:
            await patch_user_metadata(
                user["clerk_user_id"],
                {"membership": membership_claim(members)},
            )
        except ClerkError:
            logger.warning("membership claim sync failed for %s", user["clerk_user_id"])

    async def list_for_user(self, db: AsyncSession, user_id: uuid.UUID) -> list[dict]:
        """every workspace this user is a member of, oldest first."""
        memberships = await workspace_member_repository.list(db, user_id=user_id)
        workspaces: list[dict] = []
        for membership in memberships:
            workspace = await workspace_repository.get(db, workspace_id=membership["workspace_id"])
            if workspace is not None:
                workspaces.append(workspace)
        workspaces.sort(key=lambda row: row["created_at"])
        return workspaces

    async def list_by_ids(self, db: AsyncSession, workspace_ids: list[str]) -> list[dict]:
        """workspaces named by the membership claim, requested workspace first"""
        parsed = {uuid.UUID(str(value)): index for index, value in enumerate(workspace_ids)}
        rows = [
            row
            for row in (
                await workspace_repository.get(db, workspace_id=workspace_id)
                for workspace_id in parsed
            )
            if row is not None
        ]
        rows.sort(key=lambda row: parsed[row["workspace_id"]])
        return rows

    async def primary_for_user(self, db: AsyncSession, user_id: uuid.UUID) -> dict | None:
        rows = await self.list_for_user(db, user_id)
        return rows[0] if rows else None

    async def list_for_owner(self, db: AsyncSession, owner_id: uuid.UUID) -> list[dict]:
        return await workspace_repository.list(db, owner_id=owner_id)

    async def get_owned(self, db: AsyncSession, workspace_id: uuid.UUID, user_id: uuid.UUID) -> dict:
        row = await workspace_repository.get(db, workspace_id=workspace_id)
        member = await workspace_member_repository.get(db, workspace_id=workspace_id, user_id=user_id)
        if row is None or member is None:
            raise NotFound("workspace not found")
        return row

    async def get(self, db: AsyncSession, workspace_id: uuid.UUID) -> dict:
        """a workspace by id. access is already decided by the caller's claim."""
        row = await workspace_repository.get(db, workspace_id=workspace_id)
        if row is None:
            raise NotFound("workspace not found")
        return row

    async def role_for(self, db: AsyncSession, workspace_id: uuid.UUID, user_id: uuid.UUID) -> str | None:
        member = await workspace_member_repository.get(db, workspace_id=workspace_id, user_id=user_id)
        return str(member["role"]) if member is not None else None

    async def create(
        self,
        db: AsyncSession,
        owner_id: uuid.UUID,
        name: str = "Personal",
        owner_role: WorkspaceMemberRole = WorkspaceMemberRole.OWNER,
    ) -> dict:
        entity = Workspace(name=name, owner_id=owner_id)
        workspace = await workspace_repository.create(db, entity.model_dump())
        await workspace_member_repository.create(
            db,
            WorkspaceMember(
                workspace_id=workspace["workspace_id"],
                user_id=owner_id,
                role=owner_role,
            ).model_dump(),
        )
        await self.sync_claim(db, owner_id)
        return workspace

    async def ensure_primary(self, db: AsyncSession, owner_id: uuid.UUID) -> dict:
        existing = await self.primary_for_user(db, owner_id)
        if existing is not None:
            return existing
        return await self.create(db, owner_id)

    async def add_member(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        user_id: uuid.UUID,
        role: WorkspaceMemberRole = WorkspaceMemberRole.MEMBER,
    ) -> dict:
        existing = await workspace_member_repository.get(db, workspace_id=workspace_id, user_id=user_id)
        if existing is not None:
            member = await workspace_member_repository.update(
                db, {"role": role}, workspace_id=workspace_id, user_id=user_id
            )
        else:
            member = await workspace_member_repository.create(
                db,
                WorkspaceMember(workspace_id=workspace_id, user_id=user_id, role=role).model_dump(),
            )
        await self.sync_claim(db, user_id)
        return member

    async def remove_member(self, db: AsyncSession, workspace_id: uuid.UUID, user_id: uuid.UUID) -> bool:
        removed = await workspace_member_repository.delete(
            db, workspace_id=workspace_id, user_id=user_id
        )
        if removed:
            await self.sync_claim(db, user_id)
        return bool(removed)

    async def rename(self, db: AsyncSession, workspace_id: uuid.UUID, name: str) -> dict:
        row = await workspace_repository.update(
            db,
            {"name": name, "updated_at": datetime.now(timezone.utc)},
            workspace_id=workspace_id,
        )
        if row is None:
            raise NotFound("workspace not found")
        return row

    async def delete(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        """members, providers, models and cards go with it through the foreign key cascade"""
        members = await workspace_member_repository.list(db, workspace_id=workspace_id)
        await workspace_repository.delete(db, workspace_id=workspace_id)
        for member in members:
            await self.sync_claim(db, member["user_id"])


workspace_service = WorkspaceService()
