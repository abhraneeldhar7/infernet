from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from utils.helpers import utcnow

from app.core import entity
from app.core.cache import get_cache
from app.core.schema import UserTable
from app.core.storage import get_storage
from app.repositories.base import user_repository


class UserService:
    async def get(self, db: AsyncSession, user_id: str) -> entity.User | None:
        cached = await get_cache().get_user(user_id)
        if cached is not None:
            return cached
        user = await user_repository.get(db, user_id=user_id)
        if user is not None:
            await get_cache().set_user(user_id, user)
        return user

    async def create(
        self, db: AsyncSession, user_id: str, email: str, name: str, avatar_url: str | None = None
    ) -> entity.User:
        return await user_repository.create(
            db,
            entity.User(
                user_id=user_id,
                email=email,
                name=name,
                avatar_url=avatar_url,
                created_at=utcnow(),
            ),
        )

    async def update(self, db: AsyncSession, user: entity.User, changes: dict) -> entity.User:
        updated = await user_repository.update(db, user, changes)
        await get_cache().invalidate_user(updated.user_id)
        return updated

    async def upload_avatar(self, user: entity.User, content: bytes, content_type: str) -> str:
        return await get_storage().put(f"users/{user.user_id}/avatar", content, content_type)

    async def search(self, db: AsyncSession, query: str, limit: int = 20) -> list[entity.User]:
        term = query.strip()
        if not term:
            return []
        statement = (
            select(UserTable)
            .where(
                or_(
                    UserTable.email.ilike(f"%{term}%"),
                    UserTable.name.ilike(f"%{term}%"),
                )
            )
            .limit(limit)
        )
        return list((await db.execute(statement)).scalars().all())

    async def delete_by_id(self, db: AsyncSession, user_id: str) -> bool:
        from app.services.card_service import card_service
        from app.services.inbox_service import inbox_service
        from app.services.provider_service import provider_service

        await get_storage().delete(f"users/{user_id}/avatar")
        await card_service.invalidate_for_owner(db, user_id)
        await provider_service.invalidate_for_owner(db, user_id)
        await inbox_service.invalidate_user(db, user_id)
        result = await user_repository.delete(db, user_id=user_id) > 0
        if result:
            await get_cache().invalidate_user(user_id)
        return result


user_service = UserService()