import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import SQLModel
from utils.helpers import utcnow

from app.core import entity
from app.core.schema import UsageLogTable
from app.repositories.base import usage_log_repository


class UsageLogPageResponse(SQLModel):
    items: list[entity.UsageLog]
    total: int
    limit: int
    offset: int


class UsageService:
    async def record(
        self,
        db: AsyncSession,
        *,
        workspace_id: uuid.UUID,
        card_id: uuid.UUID,
        provider_id: uuid.UUID,
        model_id: uuid.UUID,
        tokens: dict[str, int],
        cost_usd: Decimal,
        cost_source: entity.CostSource = entity.CostSource.CALCULATED,
        status: entity.UsageStatus = entity.UsageStatus.OK,
        http_status: int | None = None,
        error_code: str | None = None,
        finish_reason: str | None = None,
        streamed: bool = False,
        latency_ms: int | None = None,
        created_at: datetime | None = None,
    ) -> entity.UsageLog:
        return await usage_log_repository.create(
            db,
            entity.UsageLog(
                workspace_id=workspace_id,
                card_id=card_id,
                provider_id=provider_id,
                model_id=model_id,
                status=status,
                http_status=http_status,
                error_code=error_code,
                finish_reason=finish_reason,
                streamed=streamed,
                input_tokens=tokens.get("input_tokens", 0),
                output_tokens=tokens.get("output_tokens", 0),
                cached_input_tokens=tokens.get("cached_input_tokens", 0),
                reasoning_tokens=tokens.get("reasoning_tokens", 0),
                cache_write_tokens=tokens.get("cache_write_tokens", 0),
                audio_input_tokens=tokens.get("audio_input_tokens", 0),
                audio_output_tokens=tokens.get("audio_output_tokens", 0),
                image_input_tokens=tokens.get("image_input_tokens", 0),
                image_output_tokens=tokens.get("image_output_tokens", 0),
                image_count=tokens.get("image_count", 0),
                audio_seconds=tokens.get("audio_seconds", 0),
                video_seconds=tokens.get("video_seconds", 0),
                request_count=tokens.get("request_count", 0),
                total_tokens=tokens.get("total_tokens", 0),
                cost_usd=float(cost_usd),
                cost_source=cost_source,
                latency_ms=latency_ms,
                created_at=created_at or utcnow(),
            ),
        )

    async def logs(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        from_: datetime | None = None,
        to: datetime | None = None,
        card_ids: list[uuid.UUID] | None = None,
        provider_ids: list[uuid.UUID] | None = None,
        model_ids: list[uuid.UUID] | None = None,
        statuses: list[entity.UsageStatus] | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> UsageLogPageResponse:
        conditions = [UsageLogTable.workspace_id == workspace_id]
        if from_ is not None:
            conditions.append(UsageLogTable.created_at >= from_)
        if to is not None:
            conditions.append(UsageLogTable.created_at <= to)
        if card_ids:
            conditions.append(UsageLogTable.card_id.in_(card_ids))
        if provider_ids:
            conditions.append(UsageLogTable.provider_id.in_(provider_ids))
        if model_ids:
            conditions.append(UsageLogTable.model_id.in_(model_ids))
        if statuses:
            conditions.append(UsageLogTable.status.in_(statuses))
        total = int(
            (
                await db.execute(
                    select(func.count()).select_from(UsageLogTable).where(*conditions)
                )
            ).scalar_one()
        )
        items = list(
            (
                await db.execute(
                    select(UsageLogTable)
                    .where(*conditions)
                    .order_by(UsageLogTable.created_at.desc())
                    .limit(limit)
                    .offset(offset)
                )
            )
            .scalars()
            .all()
        )
        return UsageLogPageResponse(items=items, total=total, limit=limit, offset=offset)

    async def delete_for_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        await usage_log_repository.delete(db, workspace_id=workspace_id)


usage_service = UsageService()
