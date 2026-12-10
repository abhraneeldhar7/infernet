"""user provisioning, reads and cascade delete"""
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entities import User
from app.repositories.entities import UserRepository

user_repository = UserRepository()


def public_user(row: dict) -> dict:
    return {
        "user_id": str(row["user_id"]),
        "clerk_user_id": row["clerk_user_id"],
        "email": row["email"],
        "name": row["name"],
        "created_at": row["created_at"],
    }


class UserService:
    async def find_by_clerk_id(self, db: AsyncSession, clerk_user_id: str) -> dict | None:
        rows = await user_repository.list(db, clerk_user_id=clerk_user_id)
        return rows[0] if rows else None

    async def ensure(
        self,
        db: AsyncSession,
        clerk_user_id: str,
        email: str,
        name: str | None = None,
    ) -> dict:
        """idempotent: a replayed webhook or a retried first request converges on one row"""
        existing = await self.find_by_clerk_id(db, clerk_user_id)
        if existing is not None:
            return existing
        entity = User(clerk_user_id=clerk_user_id, email=email, name=name)
        return await user_repository.create(db, entity.model_dump())

    async def get(self, db: AsyncSession, user_id: uuid.UUID) -> dict | None:
        return await user_repository.get(db, user_id=user_id)

    async def update(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        email: str | None = None,
        name: str | None = None,
    ) -> dict:
        changes: dict = {}
        if email is not None:
            changes["email"] = email
        if name is not None:
            changes["name"] = name
        return await user_repository.update(db, changes, user_id=user_id) or {}

    async def delete_by_clerk_id(self, db: AsyncSession, clerk_user_id: str) -> bool:
        removed = await user_repository.delete(db, clerk_user_id=clerk_user_id)
        return removed > 0


user_service = UserService()
