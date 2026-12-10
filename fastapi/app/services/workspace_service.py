"""workspace reads and writes, always scoped to the owner"""
import uuid
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entities import Workspace
from app.repositories.entities import WorkspaceRepository
from app.services.errors import NotFound

workspace_repository = WorkspaceRepository()


def public_workspace(row: dict) -> dict:
    return {
        "workspace_id": str(row["workspace_id"]),
        "name": row["name"],
        "owner_id": str(row["owner_id"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


class WorkspaceService:
    async def list_for_owner(self, db: AsyncSession, owner_id: uuid.UUID) -> list[dict]:
        return await workspace_repository.list(db, owner_id=owner_id)

    async def primary_for_owner(self, db: AsyncSession, owner_id: uuid.UUID) -> dict | None:
        rows = await workspace_repository.list(db, owner_id=owner_id)
        return rows[0] if rows else None

    async def get_owned(self, db: AsyncSession, workspace_id: uuid.UUID, owner_id: uuid.UUID) -> dict:
        row = await workspace_repository.get(db, workspace_id=workspace_id)
        if row is None or row["owner_id"] != owner_id:
            raise NotFound("workspace not found")
        return row

    async def create(self, db: AsyncSession, owner_id: uuid.UUID, name: str = "Personal") -> dict:
        entity = Workspace(name=name, owner_id=owner_id)
        return await workspace_repository.create(db, entity.model_dump())

    async def ensure_primary(self, db: AsyncSession, owner_id: uuid.UUID) -> dict:
        existing = await self.primary_for_owner(db, owner_id)
        if existing is not None:
            return existing
        return await self.create(db, owner_id)

    async def rename(self, db: AsyncSession, workspace_id: uuid.UUID, name: str) -> dict:
        row = await workspace_repository.update(
            db,
            {"name": name, "updated_at": datetime.now(timezone.utc)},
            workspace_id=workspace_id,
        )
        if row is None:
            raise NotFound("workspace not found")
        return row

    async def delete(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        """providers, models and cards go with it through the foreign key cascade"""
        await workspace_repository.delete(db, workspace_id=workspace_id)


workspace_service = WorkspaceService()
