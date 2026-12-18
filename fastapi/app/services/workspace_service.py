import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import get_cache
from app.core.clerk import ClerkError, patch_user_metadata
from app.core.redis import get_redis_client
from app.core.schema import User, Workspace, WorkspaceMember, WorkspaceMemberRole
from app.repositories.base import user_repository, workspace_member_repository, workspace_repository
from app.services.card_service import card_service
from app.services.errors import NotFound
from app.services.provider_service import provider_service
from utils.helpers import utcnow

def membership_claim(members: list[WorkspaceMember]) -> list[dict]:
    return [{"workspaceId": str(member.workspace_id), "role": str(member.role)} for member in members]


class WorkspaceService:
    async def get(self, db: AsyncSession, workspace_id: uuid.UUID) -> Workspace:
        cache = get_cache()
        cache_key = str(workspace_id)
        cached = await cache.get_workspace(cache_key)
        if cached is not None:
            return cached
        workspace = await workspace_repository.get(db, workspace_id=workspace_id)
        if workspace is None:
            raise NotFound("workspace not found")
        await cache.set_workspace(cache_key, workspace)
        return workspace

    async def list_for_user(self, db: AsyncSession, user_id: str) -> list[Workspace]:
        memberships = await workspace_member_repository.list(db, user_id=user_id)
        workspaces = [await self.get(db, membership.workspace_id) for membership in memberships]
        return sorted(workspaces, key=lambda workspace: workspace.created_at)

    async def list_members(self, db: AsyncSession, workspace_id: uuid.UUID) -> list[WorkspaceMember]:
        return await workspace_member_repository.list(db, workspace_id=workspace_id)

    async def list_member_users(self, db: AsyncSession, workspace_id: uuid.UUID) -> list[User]:
        statement = (
            select(User)
            .join(WorkspaceMember, WorkspaceMember.user_id == User.user_id)
            .where(WorkspaceMember.workspace_id == workspace_id)
        )
        return list((await db.execute(statement)).scalars().all())

    async def list_by_ids(self, db: AsyncSession, workspace_ids: list[str]) -> list[Workspace]:
        order = {uuid.UUID(workspace_id): index for index, workspace_id in enumerate(workspace_ids)}
        statement = select(Workspace).where(Workspace.workspace_id.in_(order))
        workspaces = list((await db.execute(statement)).scalars().all())
        return sorted(workspaces, key=lambda workspace: order[workspace.workspace_id])

    async def create(self, db: AsyncSession, name: str = "Personal") -> Workspace:
        return await workspace_repository.create(db, Workspace(name=name))

    async def get_last_workspace_id(self, user_id: str) -> str | None:
        return await get_redis_client().get(f"last_workspace:{user_id}")

    async def set_last_workspace_id(self, user_id: str, workspace_id: str) -> None:
        await get_redis_client().set(f"last_workspace:{user_id}", workspace_id)

    async def update(self, db: AsyncSession, workspace: Workspace, changes: dict) -> Workspace:
        updated = await workspace_repository.update(db, workspace, {**changes, "updated_at": utcnow()})
        await get_cache().invalidate_workspace(str(updated.workspace_id))
        return updated

    async def delete(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        await card_service.invalidate_for_workspace(db, workspace_id)
        await provider_service.invalidate_for_workspace(db, workspace_id)
        for member in await self.list_members(db, workspace_id):
            await self.remove_member(db, workspace_id, member.user_id)
        await workspace_repository.delete(db, workspace_id=workspace_id)
        await get_cache().invalidate_workspace(str(workspace_id))

    async def add_member(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        user_id: str,
        role: WorkspaceMemberRole = WorkspaceMemberRole.MEMBER,
    ) -> WorkspaceMember:
        member = await workspace_member_repository.get(db, workspace_id=workspace_id, user_id=user_id)
        if member is not None:
            member = await workspace_member_repository.update(db, member, {"role": role})
        else:
            member = await workspace_member_repository.create(
                db, WorkspaceMember(workspace_id=workspace_id, user_id=user_id, role=role)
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
