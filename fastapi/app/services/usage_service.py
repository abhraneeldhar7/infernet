import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import func, select, tuple_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import SQLModel
from utils.helpers import utcnow

from app.core import entity
from app.core.schema import ModelTable, UsageLogTable
from app.providers.providers import get_provider
from app.repositories.base import (
    card_repository,
    usage_log_repository,
    user_provider_repository,
    user_repository,
)


class UsageLogResponse(entity.UsageLog):
    card_name: str
    provider_name: str
    provider_key: str
    provider_owner: entity.User | None = None
    model_name: str | None = None


class UsageLogPageResponse(SQLModel):
    items: list[entity.UsageLog]
    total: int
    limit: int
    offset: int


class UsageLogListResponse(SQLModel):
    items: list[UsageLogResponse]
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
        model_id: str,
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
        model_ids: list[str] | None = None,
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


async def enrich_usage_logs(
    db: AsyncSession,
    logs: list[entity.UsageLog],
) -> list[UsageLogResponse]:
    if not logs:
        return []

    card_ids = {log.card_id for log in logs}
    provider_ids = {log.provider_id for log in logs}

    cards = {
        card.card_id: card
        for card in await card_repository.list_in(db, "card_id", card_ids)
    }
    providers = {
        provider.provider_id: provider
        for provider in await user_provider_repository.list_in(
            db, "provider_id", provider_ids
        )
    }
    owner_ids = {provider.owner_id for provider in providers.values()}
    owners = {
        owner.user_id: owner
        for owner in await user_repository.list_in(db, "user_id", owner_ids)
    }
    model_pairs = {
        (providers[log.provider_id].provider_key, log.model_id)
        for log in logs
        if log.provider_id in providers
    }
    models: dict[tuple[str, str], entity.Model] = {}
    if model_pairs:
        rows = (
            await db.execute(
                select(ModelTable).where(
                    tuple_(ModelTable.provider_key, ModelTable.model_id).in_(
                        list(model_pairs)
                    )
                )
            )
        ).scalars()
        models = {(row.provider_key, row.model_id): row for row in rows}

    details: list[UsageLogResponse] = []
    for log in logs:
        card = cards.get(log.card_id)
        provider = providers.get(log.provider_id)
        owner = owners.get(provider.owner_id) if provider is not None else None
        model = (
            models.get((provider.provider_key, log.model_id))
            if provider is not None
            else None
        )
        provider_label = ""
        if provider is not None:
            provider_definition = get_provider(provider.provider_key)
            provider_label = (
                provider_definition.label
                if provider_definition is not None
                else provider.name
            )
        details.append(
            UsageLogResponse(
                **log.model_dump(),
                card_name=card.name if card is not None else "",
                provider_name=provider_label,
                provider_key=provider.provider_key if provider is not None else "",
                provider_owner=owner,
                model_name=model.display_name if model is not None else None,
            )
        )
    return details


usage_service = UsageService()
