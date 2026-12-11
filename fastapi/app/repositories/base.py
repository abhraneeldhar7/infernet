from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import SQLModel

from app.core.schema import Card, SystemLog, UsageLog, User, UserProvider, Workspace, WorkspaceMember


class Repository[Entity: SQLModel]:
    entity: type[Entity]

    def __init__(self, entity: type[Entity]) -> None:
        self.entity = entity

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

    def update(self, entity: Entity, changes: dict[str, Any]) -> Entity:
        for name, value in changes.items():
            setattr(entity, name, value)
        return entity

    async def delete(self, db: AsyncSession, **keys: Any) -> int:
        statement = delete(self.entity).where(*[getattr(self.entity, key) == value for key, value in keys.items()])
        result = await db.execute(statement)
        return result.rowcount or 0


user_repository = Repository(User)
workspace_repository = Repository(Workspace)
workspace_member_repository = Repository(WorkspaceMember)
user_provider_repository = Repository(UserProvider)
card_repository = Repository(Card)
usage_log_repository = Repository(UsageLog)
system_log_repository = Repository(SystemLog)
