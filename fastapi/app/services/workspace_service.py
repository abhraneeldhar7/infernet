import uuid

from sqlalchemy.ext.asyncio import AsyncSession
from utils.helpers import utcnow

from app.core import entity
from app.core.cache import get_cache
from app.core.clerk import ClerkError, update_session_claim
from app.core.redis import get_redis_client
from app.core.storage import get_storage
from app.repositories.base import (
    user_repository,
    workspace_member_repository,
    workspace_repository,
)
from app.services.card_service import card_service
from app.core.errors import NotFound
from app.services.inbox_service import inbox_service
from app.services.provider_service import provider_service
from app.services.system_log_service import log_action
from app.services.usage_service import usage_service
from app.services.user_service import user_service


class WorkspaceMemberResponse(entity.WorkspaceMember):
    user: entity.User


def membership_claim(members: list[entity.WorkspaceMember]) -> list[entity.ClerkMembership]:
    return [
        entity.ClerkMembership(workspaceId=str(member.workspace_id), role=member.role)
        for member in members
    ]


class WorkspaceService:
    async def get(self, db: AsyncSession, workspace_id: uuid.UUID) -> entity.Workspace:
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

    async def list_for_user(self, db: AsyncSession, user_id: str) -> list[entity.Workspace]:
        memberships = await workspace_member_repository.list(db, user_id=user_id)
        workspaces = await workspace_repository.list_in(
            db, "workspace_id", [membership.workspace_id for membership in memberships]
        )
        return sorted(workspaces, key=lambda workspace: workspace.created_at)

    async def list_members(self, db: AsyncSession, workspace_id: uuid.UUID) -> list[entity.WorkspaceMember]:
        return await workspace_member_repository.list(db, workspace_id=workspace_id)

    async def list_member_details(self, db: AsyncSession, workspace_id: uuid.UUID) -> list[WorkspaceMemberResponse]:
        members = await workspace_member_repository.list(db, workspace_id=workspace_id)
        members = sorted(members, key=lambda m: m.created_at)

        users = {
            user.user_id: user
            for user in await user_repository.list_in(
                db, "user_id", {member.user_id for member in members}
            )
        }

        return [
            WorkspaceMemberResponse(
                **member.model_dump(),
                user=users[member.user_id],
            )
            for member in members
        ]

    async def list_by_ids(self, db: AsyncSession, workspace_ids: list[str]) -> list[entity.Workspace]:
        cache = get_cache()
        workspaces: dict[str, entity.Workspace] = {}
        workspace_misses: set[str] = set()
        for workspace_id in workspace_ids:
            cached = await cache.get_workspace(workspace_id)
            if cached is not None:
                workspaces[workspace_id] = cached
            else:
                workspace_misses.add(workspace_id)
        if workspace_misses:
            rows = await workspace_repository.list_in(
                db,
                "workspace_id",
                [uuid.UUID(workspace_id) for workspace_id in workspace_misses],
            )
            for workspace in rows:
                workspaces[str(workspace.workspace_id)] = workspace
                await cache.set_workspace(str(workspace.workspace_id), workspace)
        return [workspaces[workspace_id] for workspace_id in workspace_ids if workspace_id in workspaces]

    async def create(
        self, db: AsyncSession, name: str = "Personal", type: entity.WorkspaceType = entity.WorkspaceType.PERSONAL
    ) -> entity.Workspace:
        now = utcnow()
        workspace = await workspace_repository.create(
            db,
            entity.Workspace(
                name=name,
                type=type,
                logo_url=None,
                created_at=now,
                updated_at=now,
            ),
        )
        log_action(
            workspace.workspace_id,
            None,
            entity.SystemLogEntity.WORKSPACE,
            workspace.workspace_id,
            "created",
        )
        return workspace

    async def get_last_workspace_id(self, user_id: str) -> str | None:
        return await get_redis_client().get(f"last_workspace:{user_id}")

    async def set_last_workspace_id(self, user_id: str, workspace_id: str) -> None:
        await get_redis_client().set(f"last_workspace:{user_id}", workspace_id)

    async def update(
        self, db: AsyncSession, workspace: entity.Workspace, changes: dict, actor_id: str | None = None
    ) -> entity.Workspace:
        updated = await workspace_repository.update(db, workspace, {**changes, "updated_at": utcnow()})
        await get_cache().invalidate_workspace(str(updated.workspace_id))
        log_action(
            updated.workspace_id,
            actor_id,
            entity.SystemLogEntity.WORKSPACE,
            updated.workspace_id,
            "updated",
        )
        return updated

    async def upload_logo(self, workspace: entity.Workspace, content: bytes, content_type: str) -> str:
        key = f"workspaces/{workspace.workspace_id}/logo"
        return await get_storage().put(key, content, content_type)

    async def delete(
        self, db: AsyncSession, workspace_id: uuid.UUID, actor_id: str | None = None
    ) -> None:
        await usage_service.delete_for_workspace(db, workspace_id)
        await card_service.delete_for_workspace(db, workspace_id)
        await provider_service.delete_for_workspace(db, workspace_id)
        await inbox_service.invalidate_workspace(db, workspace_id)
        for member in await self.list_members(db, workspace_id):
            await self.remove_member(db, workspace_id, member.user_id, actor_id=actor_id)
        await workspace_repository.delete(db, workspace_id=workspace_id)
        await get_storage().delete(f"workspaces/{workspace_id}/logo")
        await get_cache().invalidate_workspace(str(workspace_id))
        log_action(
            workspace_id,
            actor_id,
            entity.SystemLogEntity.WORKSPACE,
            workspace_id,
            "deleted",
        )

    async def purge(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        *,
        cards: bool,
        usage: bool,
        providers: bool,
    ) -> None:
        if usage:
            await usage_service.delete_for_workspace(db, workspace_id)
        if cards:
            await card_service.delete_for_workspace(db, workspace_id)
        if providers:
            await provider_service.delete_for_workspace(db, workspace_id)

    async def add_member(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        user_id: str,
        role: entity.WorkspaceMemberRole = entity.WorkspaceMemberRole.MEMBER,
        actor_id: str | None = None,
    ) -> entity.WorkspaceMember:
        member = await workspace_member_repository.get(db, workspace_id=workspace_id, user_id=user_id)
        if member is not None:
            member = await workspace_member_repository.update(
                db, member, {"role": role, "updated_at": utcnow()}
            )
        else:
            now = utcnow()
            member = await workspace_member_repository.create(
                db,
                entity.WorkspaceMember(
                    workspace_id=workspace_id,
                    user_id=user_id,
                    role=role,
                    created_at=now,
                    updated_at=now,
                ),
            )
        await self.sync_claim(db, user_id)
        log_action(
            workspace_id,
            actor_id,
            entity.SystemLogEntity.WORKSPACE,
            workspace_id,
            "member_granted",
        )
        return member

    async def remove_member(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        user_id: str,
        actor_id: str | None = None,
    ) -> None:
        await workspace_member_repository.delete(db, workspace_id=workspace_id, user_id=user_id)
        await self.sync_claim(db, user_id)
        log_action(
            workspace_id,
            actor_id,
            entity.SystemLogEntity.WORKSPACE,
            workspace_id,
            "member_revoked",
        )

    async def set_member_role(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        user_id: str,
        role: entity.WorkspaceMemberRole,
        actor_id: str | None = None,
    ) -> entity.WorkspaceMember:
        member = await workspace_member_repository.get(db, workspace_id=workspace_id, user_id=user_id)
        if member is None:
            raise NotFound("member not found")
        updated = await workspace_member_repository.update(
            db, member, {"role": role, "updated_at": utcnow()}
        )
        await self.sync_claim(db, user_id)
        log_action(
            workspace_id,
            actor_id,
            entity.SystemLogEntity.WORKSPACE,
            workspace_id,
            "member_updated",
        )
        return updated

    async def sync_claim(self, db: AsyncSession, user_id: str) -> None:
        user = await user_service.get(db, user_id)
        if user is None:
            return
        members = await workspace_member_repository.list(db, user_id=user_id)
        try:
            await update_session_claim(user.user_id, membership=membership_claim(members))
        except ClerkError:
            pass


workspace_service = WorkspaceService()
