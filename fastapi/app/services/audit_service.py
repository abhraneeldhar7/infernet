import json
import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.entities import SystemLog
from app.repositories.entities import system_log_repository

SECRET_FIELDS = frozenset({"encrypted_key", "key_hash", "api_key", "secret", "token"})

WATCHED_FIELDS = frozenset(
    {
        "name",
        "email",
        "provider_key",
        "provider_id",
        "model_id",
        "status",
        "token_quota_daily",
        "token_quota_monthly",
        "max_output_tokens",
        "soft_threshold_pct",
    }
)


def safe_changes(values: dict[str, Any] | None) -> dict[str, Any] | None:
    if not values:
        return None
    cleaned = {
        name: str(value) if isinstance(value, uuid.UUID) else value
        for name, value in values.items()
        if name in WATCHED_FIELDS and name not in SECRET_FIELDS
    }
    return cleaned or None


class AuditService:
    async def write(
        self,
        db: AsyncSession,
        *,
        workspace_id: uuid.UUID,
        entity_type: str,
        entity_id: uuid.UUID,
        action: str,
        actor_id: uuid.UUID | None = None,
        changes: dict[str, Any] | None = None,
    ) -> None:
        cleaned = safe_changes(changes)
        await system_log_repository.create(
            db,
            SystemLog(
                workspace_id=workspace_id,
                actor_id=actor_id,
                entity_type=entity_type,
                entity_id=entity_id,
                action=action,
                changes=json.dumps(cleaned, default=str) if cleaned else None,
            ),
        )

    async def list_for_entity(
        self,
        db: AsyncSession,
        entity_type: str,
        entity_id: uuid.UUID,
        limit: int = 50,
    ) -> list[SystemLog]:
        statement = (
            select(SystemLog)
            .where(SystemLog.entity_type == entity_type, SystemLog.entity_id == entity_id)
            .order_by(SystemLog.created_at.desc())
            .limit(max(1, min(limit, 200)))
        )
        return list((await db.execute(statement)).scalars().all())


audit_service = AuditService()
