import uuid

from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import SQLModel

from app.core.cache import get_cache
from app.core.entity import InboxItem, InboxScope
from app.core.schema import InboxItemTable
from app.repositories.base import inbox_repository
from app.core.errors import NotFound


class InboxListResponse(SQLModel):
    user: list[InboxItem]
    workspace: list[InboxItem]


class InboxService:
    async def list(
        self,
        db: AsyncSession,
        user_id: str,
        workspace_id: uuid.UUID | None = None,
    ) -> InboxListResponse:
        cache = get_cache()
        user_items = await cache.get_inbox_for_user(user_id)
        workspace_items: list[InboxItem] | None = None
        if workspace_id is not None:
            workspace_items = await cache.get_inbox_for_workspace(str(workspace_id))
        if user_items is not None and (workspace_id is None or workspace_items is not None):
            return InboxListResponse(user=user_items, workspace=workspace_items or [])

        user_condition = and_(
            InboxItemTable.scope == InboxScope.USER,
            InboxItemTable.user_id == user_id,
        )
        conditions = user_condition
        if workspace_id is not None:
            conditions = or_(
                user_condition,
                and_(
                    InboxItemTable.scope == InboxScope.WORKSPACE,
                    InboxItemTable.workspace_id == workspace_id,
                ),
            )
        statement = (
            select(InboxItemTable)
            .where(conditions)
            .order_by(InboxItemTable.created_at.desc())
        )
        rows = list((await db.execute(statement)).scalars().all())

        if user_items is None:
            user_items = [item for item in rows if item.scope == InboxScope.USER]
            await cache.set_inbox_for_user(user_id, user_items)
        if workspace_id is not None and workspace_items is None:
            workspace_items = [item for item in rows if item.scope == InboxScope.WORKSPACE]
            await cache.set_inbox_for_workspace(str(workspace_id), workspace_items)
        return InboxListResponse(user=user_items, workspace=workspace_items or [])

    async def get(self, db: AsyncSession, inbox_id: uuid.UUID) -> InboxItem:
        cache = get_cache()
        cached = await cache.get_inbox(str(inbox_id))
        if cached is not None:
            return cached
        item = await inbox_repository.get(db, inbox_id=inbox_id)
        if item is None:
            raise NotFound("inbox item not found")
        await cache.set_inbox(item)
        return item

    async def mark_seen(self, db: AsyncSession, item: InboxItem) -> InboxItem:
        if item.seen:
            return item
        updated = await inbox_repository.update(db, item, {"seen": True})
        cache = get_cache()
        await cache.invalidate_inbox(str(updated.inbox_id))
        if item.scope == InboxScope.USER and item.user_id:
            await cache.invalidate_inbox_for_user(item.user_id)
        elif item.workspace_id:
            await cache.invalidate_inbox_for_workspace(str(item.workspace_id))
        return updated

    async def invalidate_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        items = await inbox_repository.list(db, workspace_id=workspace_id)
        cache = get_cache()
        for item in items:
            await cache.invalidate_inbox(str(item.inbox_id))
        await cache.invalidate_inbox_for_workspace(str(workspace_id))

    async def invalidate_user(self, db: AsyncSession, user_id: str) -> None:
        items = await inbox_repository.list(db, user_id=user_id)
        cache = get_cache()
        for item in items:
            await cache.invalidate_inbox(str(item.inbox_id))
        await cache.invalidate_inbox_for_user(user_id)


inbox_service = InboxService()
