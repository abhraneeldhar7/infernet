from sqlalchemy.ext.asyncio import AsyncSession

from app.core.schema import User
from app.core.storage import get_storage
from app.repositories.base import user_repository


class UserService:
    async def find_by_id(self, db: AsyncSession, user_id: str) -> User | None:
        return await user_repository.get(db, user_id=user_id)

    async def get(self, db: AsyncSession, user_id: str) -> User | None:
        return await user_repository.get(db, user_id=user_id)

    async def create(
        self, db: AsyncSession, user_id: str, email: str, name: str | None = None, avatar_url: str | None = None
    ) -> User:
        return await user_repository.create(
            db, User(user_id=user_id, email=email, name=name, avatar_url=avatar_url)
        )

    async def update(self, db: AsyncSession, user: User, changes: dict) -> User:
        return user_repository.update(user, changes)

    async def update_avatar(self, db: AsyncSession, user: User, content: bytes, content_type: str) -> User:
        avatar_url = await get_storage().put_avatar(user.user_id, content, content_type)
        return user_repository.update(user, {"avatar_url": avatar_url})

    async def delete_by_id(self, db: AsyncSession, user_id: str) -> bool:
        await get_storage().delete_avatar(user_id)
        return await user_repository.delete(db, user_id=user_id) > 0


user_service = UserService()
