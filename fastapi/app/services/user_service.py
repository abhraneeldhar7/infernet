from sqlalchemy.ext.asyncio import AsyncSession

from app.core.schema import User
from app.repositories.base import user_repository


class UserService:
    async def find_by_id(self, db: AsyncSession, user_id: str) -> User | None:
        return await user_repository.get(db, user_id=user_id)

    async def get(self, db: AsyncSession, user_id: str) -> User | None:
        return await user_repository.get(db, user_id=user_id)

    async def create(self, db: AsyncSession, user_id: str, email: str, name: str | None = None) -> User:
        return await user_repository.create(db, User(user_id=user_id, email=email, name=name))

    async def update(self, db: AsyncSession, user: User, changes: dict) -> User:
        return user_repository.update(user, changes)

    async def delete_by_id(self, db: AsyncSession, user_id: str) -> bool:
        return await user_repository.delete(db, user_id=user_id) > 0


user_service = UserService()
