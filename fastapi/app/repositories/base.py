from collections.abc import Iterable
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy import update as sql_update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.attributes import set_committed_value
from sqlmodel import SQLModel

from app.core.schema import (
    CardTable,
    InboxItemTable,
    ModelTable,
    SystemLogTable,
    UsageLogTable,
    UserProviderTable,
    UserTable,
    WorkspaceMemberTable,
    WorkspaceTable,
)


class Repository[Entity: SQLModel]:
    entity: type[Entity]

    def __init__(self, entity: type[Entity], *primary_keys: str) -> None:
        self.entity = entity
        self.primary_keys = primary_keys

    async def get(self, db: AsyncSession, **keys: Any) -> Entity | None:
        return (await db.execute(select(self.entity).filter_by(**keys).limit(1))).scalar_one_or_none()

    async def list(self, db: AsyncSession, **filters: Any) -> list[Entity]:
        statement = select(self.entity).filter_by(**filters)
        return list((await db.execute(statement)).scalars().all())

    async def list_in(
        self,
        db: AsyncSession,
        key: str,
        values: Iterable[Any],
    ) -> list[Entity]:
        items = list(values)
        if not items:
            return []
        statement = select(self.entity).where(getattr(self.entity, key).in_(items))
        return list((await db.execute(statement)).scalars().all())

    async def create(self, db: AsyncSession, entity: SQLModel) -> Entity:
        row = entity if isinstance(entity, self.entity) else self.entity.model_validate(entity.model_dump())
        db.add(row)
        await db.flush()
        return row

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
            if hasattr(entity, "_sa_instance_state"):
                set_committed_value(entity, name, value)
            else:
                setattr(entity, name, value)
        return entity

    async def delete(self, db: AsyncSession, **keys: Any) -> int:
        statement = delete(self.entity).where(*[getattr(self.entity, key) == value for key, value in keys.items()])
        result = await db.execute(statement)
        return result.rowcount or 0


user_repository = Repository(UserTable, "user_id")
workspace_repository = Repository(WorkspaceTable, "workspace_id")
workspace_member_repository = Repository(WorkspaceMemberTable, "workspace_id", "user_id")
user_provider_repository = Repository(UserProviderTable, "provider_id")
model_repository = Repository(ModelTable, "provider_key", "model_id")
card_repository = Repository(CardTable, "card_id")
usage_log_repository = Repository(UsageLogTable, "usage_id")
inbox_repository = Repository(InboxItemTable, "inbox_id")
system_log_repository = Repository(SystemLogTable, "log_id")
