"""generic repository over sqlalchemy core

every repository is a thin subclass that names its table and primary key.
queries stay explicit, no lazy loading, no surprise commits: the session
dependency in app/core/database.py owns the transaction.
"""
from typing import Any, ClassVar

from sqlalchemy import delete, insert, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entities import BaseEntity
from app.models.tables import TABLES


class Repository:
    table_name: ClassVar[str]
    entity: ClassVar[type[BaseEntity]]
    primary_key: ClassVar[tuple[str, ...]]
    column_names: ClassVar[tuple[str, ...]]

    def __init_subclass__(cls, **kwargs: Any) -> None:
        super().__init_subclass__(**kwargs)
        cls.table = TABLES[cls.table_name]
        cls.column_names = cls.entity.columns

    async def get(self, db: AsyncSession, **keys: Any) -> dict | None:
        result = await db.execute(select(self.table).filter_by(**keys))
        row = result.mappings().first()
        return dict(row) if row else None

    async def list(self, db: AsyncSession, **filters: Any) -> list[dict]:
        statement = select(self.table)
        if filters:
            statement = statement.where(
                *[self.table.c[name] == value for name, value in filters.items()]
            )
        result = await db.execute(statement)
        return [dict(row) for row in result.mappings().all()]

    async def create(self, db: AsyncSession, values: dict[str, Any]) -> dict:
        payload = {name: values[name] for name in self.column_names}
        await db.execute(insert(self.table).values(payload))
        created = await self.get(db, **{name: values[name] for name in self.primary_key})
        if created is None:
            raise RuntimeError(f"{self.table_name} insert did not persist")
        return created

    async def update(self, db: AsyncSession, changes: dict[str, Any], **keys: Any) -> dict | None:
        payload = {name: value for name, value in changes.items() if name in self.column_names}
        if payload:
            await db.execute(update(self.table).where(
                *[self.table.c[name] == value for name, value in keys.items()]
            ).values(**payload))
        return await self.get(db, **keys)

    async def delete(self, db: AsyncSession, **keys: Any) -> int:
        result = await db.execute(delete(self.table).where(
            *[self.table.c[name] == value for name, value in keys.items()]
        ))
        return result.rowcount or 0
