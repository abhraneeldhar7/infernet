import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.schema import InboxItem, InboxScope
from app.repositories.base import inbox_repository
from app.services.errors import NotFound


class InboxService:
    async def list_user(self, db: AsyncSession, user_id: str, limit: int = 20, offset: int = 0) -> list[InboxItem]:
        return await self._list(
            db, InboxItem.scope == InboxScope.USER, InboxItem.user_id == user_id, limit=limit, offset=offset
        )

    async def list_workspace(
        self, db: AsyncSession, workspace_id: uuid.UUID, limit: int = 20, offset: int = 0
    ) -> list[InboxItem]:
        return await self._list(
            db,
            InboxItem.scope == InboxScope.WORKSPACE,
            InboxItem.workspace_id == workspace_id,
            limit=limit,
            offset=offset,
        )

    async def _list(self, db: AsyncSession, *conditions, limit: int, offset: int) -> list[InboxItem]:
        statement = (
            select(InboxItem)
            .where(*conditions)
            .order_by(InboxItem.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        return list((await db.execute(statement)).scalars().all())

    async def get(self, db: AsyncSession, inbox_id: uuid.UUID) -> InboxItem:
        item = await inbox_repository.get(db, inbox_id=inbox_id)
        if item is None:
            raise NotFound("inbox item not found")
        return item

    async def mark_seen(self, db: AsyncSession, item: InboxItem) -> InboxItem:
        if item.seen:
            return item
        return await inbox_repository.update(db, item, {"seen": True})


inbox_service = InboxService()
