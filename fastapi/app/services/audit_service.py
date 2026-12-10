"""system_logs, the record of who changed what

kept forever, one row per mutation of a user, workspace, provider or card.
safe_changes is the only way in and it drops secrets, so an encrypted key or a
card hash can never reach the table.
"""
import json
import logging
import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entities import SystemLog
from app.models.tables import TABLES
from app.repositories.entities import SystemLogRepository

logger = logging.getLogger(__name__)

system_log_repository = SystemLogRepository()

# never written to the log, whatever the caller passes
SECRET_FIELDS = frozenset({"encrypted_key", "key_hash", "api_key", "secret", "token"})

# the fields worth recording on a normal mutation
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
    """the subset of a mutation that is safe and useful to keep"""
    if not values:
        return None
    cleaned: dict[str, Any] = {}
    for name, value in values.items():
        if name in SECRET_FIELDS or name not in WATCHED_FIELDS:
            continue
        cleaned[name] = str(value) if isinstance(value, uuid.UUID) else value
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
        """record one mutation.

        never raises. the mutation already succeeded, so an audit fault must
        not turn it into a failed request.
        """
        cleaned = safe_changes(changes)
        entity = SystemLog(
            workspace_id=workspace_id,
            actor_id=actor_id,
            entity_type=entity_type,
            entity_id=entity_id,
            action=action,
            changes=json.dumps(cleaned, default=str) if cleaned else None,
        )
        try:
            await system_log_repository.create(db, entity.model_dump())
        except Exception:  # noqa: BLE001
            logger.exception("system log write failed for %s %s", entity_type, action)

    async def list_for_entity(
        self,
        db: AsyncSession,
        entity_type: str,
        entity_id: uuid.UUID,
        limit: int = 50,
    ) -> list[dict]:
        table = TABLES["system_logs"]
        statement = (
            select(table)
            .where(table.c.entity_type == entity_type, table.c.entity_id == entity_id)
            .order_by(table.c.created_at.desc())
            .limit(max(1, min(limit, 200)))
        )
        rows = await db.execute(statement)
        return [dict(row) for row in rows.mappings().all()]


audit_service = AuditService()
