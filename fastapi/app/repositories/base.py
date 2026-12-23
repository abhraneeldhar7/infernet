from typing import Any

from sqlalchemy import delete, select, update as sql_update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.attributes import set_committed_value
from sqlmodel import SQLModel

from app.core.schema import Card, InboxItem, SystemLog, UsageLog, User, UserProvider, Workspace, WorkspaceMember


class Repository[Entity: SQLModel]:
    entity: type[Entity]

    def __init__(self, entity: type[Entity], *primary_keys: str) -> None:
        self.entity = entity
        self.primary_keys = primary_keys

    async def get(self, db: AsyncSession, **keys: Any) -> Entity | None:
        return (await db.execute(select(self.entity).filter_by(**keys).limit(1))).scalar_one_or_none()

    async def list(self, db: AsyncSession, order_by: str | None = None, **filters: Any) -> list[Entity]:
        statement = select(self.entity).filter_by(**filters)
        if order_by:
            statement = statement.order_by(getattr(self.entity, order_by))
        return list((await db.execute(statement)).scalars().all())

    async def create(self, db: AsyncSession, entity: Entity) -> Entity:
        db.add(entity)
        await db.flush()
        return entity

    async def update(self, db: AsyncSession, entity: Entity, changes: dict[str, Any]) -> Entity:
        if not changes:
            return entity
        statement = (
            sql_update(self.entity)
            .where(*[getattr(self.entity, key) == getattr(entity, key) for key in self.primary_keys])
            .values(**changes)
            .execution_options(synchronize_session=False)
        )
        await db.execute(statement)
        for name, value in changes.items():
            set_committed_value(entity, name, value)
        return entity

    async def delete(self, db: AsyncSession, **keys: Any) -> int:
        statement = delete(self.entity).where(*[getattr(self.entity, key) == value for key, value in keys.items()])
        result = await db.execute(statement)
        return result.rowcount or 0


user_repository = Repository(User, "user_id")
workspace_repository = Repository(Workspace, "workspace_id")
workspace_member_repository = Repository(WorkspaceMember, "workspace_id", "user_id")
user_provider_repository = Repository(UserProvider, "provider_id")
card_repository = Repository(Card, "card_id")
usage_log_repository = Repository(UsageLog, "usage_id")
inbox_repository = Repository(InboxItem, "inbox_id")
system_log_repository = Repository(SystemLog, "log_id")
