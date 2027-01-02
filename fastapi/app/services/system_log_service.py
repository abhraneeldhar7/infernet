import asyncio
import logging
import uuid

from utils.helpers import utcnow

from app.core.database import AsyncSessionLocal
from app.core.entity import SystemLog, SystemLogEntity
from app.repositories.base import system_log_repository

logger = logging.getLogger(__name__)
_tasks: set[asyncio.Task] = set()


def log_action(
    workspace_id: uuid.UUID,
    actor_id: str | None,
    entity_type: SystemLogEntity,
    entity_id: uuid.UUID,
    action: str,
) -> None:
    # fire and forget with its own session so logging never blocks or breaks the request
    task = asyncio.create_task(
        _write(workspace_id, actor_id, entity_type, entity_id, action)
    )
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)


async def _write(
    workspace_id: uuid.UUID,
    actor_id: str | None,
    entity_type: SystemLogEntity,
    entity_id: uuid.UUID,
    action: str,
) -> None:
    try:
        async with AsyncSessionLocal() as db:
            await system_log_repository.create(
                db,
                SystemLog(
                    log_id=uuid.uuid4(),
                    workspace_id=workspace_id,
                    actor_id=actor_id,
                    entity_type=entity_type,
                    entity_id=entity_id,
                    action=action,
                    created_at=utcnow(),
                ),
            )
            await db.commit()
    except Exception:  # noqa: BLE001
        logger.exception(
            "system log write failed",
            extra={
                "workspace_id": str(workspace_id),
                "actor_id": actor_id,
                "entity_type": str(entity_type),
                "entity_id": str(entity_id),
                "action": action,
            },
        )


async def drain_system_logs(timeout: float = 5.0) -> None:
    if not _tasks:
        return
    try:
        await asyncio.wait_for(asyncio.gather(*list(_tasks), return_exceptions=True), timeout=timeout)
    except TimeoutError:
        logger.warning("system log drain timed out")
