import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import SQLModel

from app.core.entity import InboxItem, InboxScope
from app.core.schema import InboxItemTable
from app.repositories.base import inbox_repository
from app.services.errors import NotFound


class InboxListResponse(SQLModel):
    user: list[InboxItem]
    workspace: list[InboxItem]


class InboxService:
    async def list(
        self,
        db: AsyncSession,
        user_id: str,
        workspace_id: uuid.UUID | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> InboxListResponse:
        user_items = await self._list(
            db,
            InboxItemTable.scope == InboxScope.USER,
            InboxItemTable.user_id == user_id,
            limit=limit,
            offset=offset,
        )
        workspace_items: list[InboxItem] = []
        if workspace_id is not None:
            workspace_items = await self._list(
                db,
                InboxItemTable.scope == InboxScope.WORKSPACE,
                InboxItemTable.workspace_id == workspace_id,
                limit=limit,
                offset=offset,
            )
        return InboxListResponse(user=user_items, workspace=workspace_items)

    async def _list(self, db: AsyncSession, *conditions, limit: int, offset: int) -> list[InboxItem]:
        statement = (
            select(InboxItemTable)
            .where(*conditions)
            .order_by(InboxItemTable.created_at.desc())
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
