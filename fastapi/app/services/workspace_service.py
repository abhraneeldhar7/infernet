"""workspace reads and writes

access always comes from workspace_members. owner_id records who created the
workspace, it is not the access rule. every create writes an admin membership
for the creator so the two never drift.
"""
import uuid
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entities import Workspace, WorkspaceMember, WorkspaceMemberRole
from app.repositories.entities import WorkspaceMemberRepository, WorkspaceRepository
from app.services.errors import NotFound

workspace_repository = WorkspaceRepository()
workspace_member_repository = WorkspaceMemberRepository()


def public_workspace(row: dict) -> dict:
    return {
        "workspace_id": str(row["workspace_id"]),
        "name": row["name"],
        "owner_id": str(row["owner_id"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


class WorkspaceService:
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

    async def create(
        self,
        db: AsyncSession,
        owner_id: uuid.UUID,
        name: str = "Personal",
        owner_role: WorkspaceMemberRole = WorkspaceMemberRole.ADMIN,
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
        return workspace

    async def ensure_primary(self, db: AsyncSession, owner_id: uuid.UUID) -> dict:
        existing = await self.primary_for_user(db, owner_id)
        if existing is not None:
            return existing
        return await self.create(db, owner_id)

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
        await workspace_repository.delete(db, workspace_id=workspace_id)


workspace_service = WorkspaceService()
