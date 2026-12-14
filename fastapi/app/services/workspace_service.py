import uuid
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clerk import ClerkError, patch_user_metadata
from utils.helpers import utcnow
from app.core.schema import Workspace, WorkspaceMember, WorkspaceMemberRole
from app.repositories.base import user_repository, workspace_member_repository, workspace_repository
from app.services.errors import NotFound


def membership_claim(members: list[WorkspaceMember]) -> list[dict]:
    return [{"workspaceId": str(member.workspace_id), "role": str(member.role)} for member in members]


class WorkspaceService:
    async def get(self, db: AsyncSession, workspace_id: uuid.UUID) -> Workspace:
        workspace = await workspace_repository.get(db, workspace_id=workspace_id)
        if workspace is None:
            raise NotFound("workspace not found")
        return workspace

    async def list_for_user(self, db: AsyncSession, user_id: str) -> list[Workspace]:
        memberships = await workspace_member_repository.list(db, user_id=user_id)
        workspaces = []
        for membership in memberships:
            workspace = await workspace_repository.get(db, workspace_id=membership.workspace_id)
            if workspace is not None:
                workspaces.append(workspace)
        return sorted(workspaces, key=lambda workspace: workspace.created_at)

    async def list_members(self, db: AsyncSession, workspace_id: uuid.UUID) -> list[WorkspaceMember]:
        return await workspace_member_repository.list(db, workspace_id=workspace_id)

    async def list_by_ids(self, db: AsyncSession, workspace_ids: list[str]) -> list[Workspace]:
        order = {uuid.UUID(workspace_id): index for index, workspace_id in enumerate(workspace_ids)}
        workspaces = []
        for workspace_id in order:
            workspace = await workspace_repository.get(db, workspace_id=workspace_id)
            if workspace is not None:
                workspaces.append(workspace)
        return sorted(workspaces, key=lambda workspace: order[workspace.workspace_id])

    async def create(
        self,
        db: AsyncSession,
        owner_id: str,
        name: str = "Personal",
        role: WorkspaceMemberRole = WorkspaceMemberRole.OWNER,
    ) -> Workspace:
        workspace = await workspace_repository.create(db, Workspace(name=name))
        await self.add_member(db, workspace.workspace_id, owner_id, role)
        return workspace

    async def update(self, db: AsyncSession, workspace: Workspace, changes: dict) -> Workspace:
        return workspace_repository.update(workspace, {**changes, "updated_at": utcnow()})

    async def delete(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        members = await workspace_member_repository.list(db, workspace_id=workspace_id)
        for member in members:
            await workspace_member_repository.delete(db, workspace_id=workspace_id, user_id=member.user_id)
        await workspace_repository.delete(db, workspace_id=workspace_id)
        for member in members:
            await self.sync_claim(db, member.user_id)

    async def add_member(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        user_id: str,
        role: WorkspaceMemberRole = WorkspaceMemberRole.MEMBER,
    ) -> WorkspaceMember:
        member = await workspace_member_repository.get(db, workspace_id=workspace_id, user_id=user_id)
        member = (
            workspace_member_repository.update(member, {"role": role})
            if member is not None
            else await workspace_member_repository.create(
                db, WorkspaceMember(workspace_id=workspace_id, user_id=user_id, role=role)
            )
        )
        await self.sync_claim(db, user_id)
        return member

    async def remove_member(self, db: AsyncSession, workspace_id: uuid.UUID, user_id: str) -> None:
        await workspace_member_repository.delete(db, workspace_id=workspace_id, user_id=user_id)
        await self.sync_claim(db, user_id)

    async def sync_claim(self, db: AsyncSession, user_id: str) -> None:
        user = await user_repository.get(db, user_id=user_id)
        if user is None:
            return
        members = await workspace_member_repository.list(db, user_id=user_id)
        try:
            await patch_user_metadata(user.user_id, {"membership": membership_claim(members)})
        except ClerkError:
            pass


workspace_service = WorkspaceService()
