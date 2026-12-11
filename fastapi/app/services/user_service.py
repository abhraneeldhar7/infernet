import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.entities import User
from app.repositories.entities import user_repository


class UserService:
    async def find_by_clerk_id(self, db: AsyncSession, clerk_user_id: str) -> User | None:
        return await user_repository.get(db, clerk_user_id=clerk_user_id)

    async def get(self, db: AsyncSession, user_id: uuid.UUID) -> User | None:
        return await user_repository.get(db, user_id=user_id)

    async def create(self, db: AsyncSession, clerk_user_id: str, email: str, name: str | None = None) -> User:
        return await user_repository.create(db, User(clerk_user_id=clerk_user_id, email=email, name=name))

    async def update(self, db: AsyncSession, user: User, changes: dict) -> User:
        return user_repository.update(user, changes)

    async def delete_by_clerk_id(self, db: AsyncSession, clerk_user_id: str) -> bool:
        return await user_repository.delete(db, clerk_user_id=clerk_user_id) > 0


user_service = UserService()
