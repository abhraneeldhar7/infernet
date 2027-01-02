import asyncio
import logging
import uuid
from dataclasses import dataclass, field
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import entity
from app.core.database import AsyncSessionLocal
from app.core.schema import UsageLogTable
from app.repositories.base import usage_log_repository
from utils.helpers import utcnow

logger = logging.getLogger(__name__)

MAX_WORKSPACES = 10
MAX_ROWS_PER_WORKSPACE = 5000
TRIM_ROWS = 500
FLUSH_INTERVAL_SECONDS = 60
FLUSH_CHUNK_SIZE = 500



@dataclass
class _ReadRange:
    from_: datetime
    to: datetime
    logs: list[entity.UsageLog] = field(default_factory=list)


@dataclass
class _ReadBucket:
    workspace_id: uuid.UUID
    ranges: list[_ReadRange] = field(default_factory=list)
    last_accessed: datetime = field(default_factory=utcnow)

@dataclass
class _WriteBucket:
    workspace_id: uuid.UUID
    logs: list[entity.UsageLog] = field(default_factory=list)
    last_accessed: datetime = field(default_factory=utcnow)




def _in_range(value: datetime, from_: datetime | None, to: datetime | None) -> bool:
    if from_ is not None and value < from_:
        return False
    if to is not None and value >= to:
        return False
    return True


def _to_entity(row: UsageLogTable) -> entity.UsageLog:
    return entity.UsageLog.model_validate(row, from_attributes=True)


def _sort_logs(logs: list[entity.UsageLog]) -> list[entity.UsageLog]:
    return sorted(logs, key=lambda log: (log.created_at, str(log.usage_id)))


def _dedupe_logs(logs: list[entity.UsageLog]) -> list[entity.UsageLog]:
    seen: set[uuid.UUID] = set()
    unique: list[entity.UsageLog] = []
    for log in logs:
        if log.usage_id in seen:
            continue
        seen.add(log.usage_id)
        unique.append(log)
    return unique


def _gaps(
    ranges: list[_ReadRange], from_: datetime, to: datetime
) -> list[tuple[datetime, datetime]]:
    gaps: list[tuple[datetime, datetime]] = []
    cursor = from_
    for cached in ranges:
        if cached.to <= cursor:
            continue
        if cached.from_ >= to:
            break
        if cached.from_ > cursor:
            gaps.append((cursor, min(cached.from_, to)))
        cursor = max(cursor, cached.to)
        if cursor >= to:
            break
    if cursor < to:
        gaps.append((cursor, to))
    return gaps


class UsageEngine:
    def __init__(self) -> None:
        self._write_buckets: dict[uuid.UUID, _WriteBucket] = {}
        self._read_buckets: dict[uuid.UUID, _ReadBucket] = {}
        self._generation: dict[uuid.UUID, int] = {}
        self._flush_lock = asyncio.Lock()

    async def append(self, log: entity.UsageLog) -> None:
        workspace_id = log.workspace_id
        bucket = self._write_buckets.get(workspace_id)
        if bucket is None:
            if len(self._write_buckets) >= MAX_WORKSPACES:
                victim = min(
                    self._write_buckets.items(),
                    key=lambda item: item[1].last_accessed,
                )[0]
                await self._flush_workspace(victim)
                if victim in self._write_buckets and len(self._write_buckets) >= MAX_WORKSPACES:
                    self._write_buckets.pop(victim, None)
            bucket = self._write_buckets.setdefault(
                workspace_id, _WriteBucket(workspace_id=workspace_id)
            )
        bucket.logs.append(log)
        bucket.last_accessed = utcnow()

    async def resolve(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        from_: datetime | None = None,
        to: datetime | None = None,
    ) -> list[entity.UsageLog]:
        now = utcnow()
        if from_ is not None and to is not None and from_ < to:
            rows = await self._resolve_bounded(db, workspace_id, from_, to, now)
        else:
            rows = await self._fetch_db(db, workspace_id, from_, to)

        bucket = self._write_buckets.get(workspace_id)
        if bucket is not None:
            bucket.last_accessed = now
            rows = _dedupe_logs(
                [
                    *rows,
                    *(
                        log
                        for log in bucket.logs
                        if _in_range(log.created_at, from_, to)
                    ),
                ]
            )
        return rows

    async def _resolve_bounded(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        from_: datetime,
        to: datetime,
        now: datetime,
    ) -> list[entity.UsageLog]:
        bucket = self._read_buckets.get(workspace_id)
        generation = self._generation.get(workspace_id, 0)

        if bucket is None:
            fetched = await self._fetch_db(db, workspace_id, from_, to)
            if self._generation.get(workspace_id, 0) == generation:
                bucket = self._new_read_bucket(workspace_id, now)
                self._add_read_range(workspace_id, bucket, from_, to, fetched)
            return fetched

        bucket.last_accessed = now
        earliest = bucket.ranges[0].from_ if bucket.ranges else None
        rows = [
            log
            for cached in bucket.ranges
            for log in cached.logs
            if from_ <= log.created_at < to
        ]

        fetched_gaps: list[tuple[datetime, datetime, list[entity.UsageLog], bool]] = []
        for gap_from, gap_to in _gaps(bucket.ranges, from_, to):
            logs = await self._fetch_db(db, workspace_id, gap_from, gap_to)
            rows.extend(logs)
            store = earliest is None or gap_from >= earliest
            fetched_gaps.append((gap_from, gap_to, logs, store))

        if self._generation.get(workspace_id, 0) == generation:
            if self._read_buckets.get(workspace_id) is bucket:
                for gap_from, gap_to, logs, store in fetched_gaps:
                    if store and self._read_buckets.get(workspace_id) is bucket:
                        self._add_read_range(workspace_id, bucket, gap_from, gap_to, logs)
        return rows

    def _new_read_bucket(
        self, workspace_id: uuid.UUID, now: datetime
    ) -> _ReadBucket:
        if len(self._read_buckets) >= MAX_WORKSPACES:
            victim = min(
                self._read_buckets.items(),
                key=lambda item: item[1].last_accessed,
            )[0]
            self._read_buckets.pop(victim, None)
        bucket = _ReadBucket(workspace_id=workspace_id, last_accessed=now)
        self._read_buckets[workspace_id] = bucket
        return bucket

    def _add_read_range(
        self,
        workspace_id: uuid.UUID,
        bucket: _ReadBucket,
        from_: datetime,
        to: datetime,
        logs: list[entity.UsageLog],
    ) -> None:
        bucket.ranges.append(
            _ReadRange(
                workspace_id=workspace_id,
                from_=from_,
                to=to,
                logs=_sort_logs(list(logs)),
            )
        )
        bucket.ranges.sort(key=lambda cached: cached.from_)
        merged: list[_ReadRange] = []
        for cached in bucket.ranges:
            if merged and cached.from_ <= merged[-1].to:
                previous = merged[-1]
                previous.to = max(previous.to, cached.to)
                previous.logs = _sort_logs(
                    _dedupe_logs([*previous.logs, *cached.logs])
                )
            else:
                merged.append(cached)
        bucket.ranges = merged
        self._trim_read_bucket(bucket)
        if not bucket.ranges and self._read_buckets.get(workspace_id) is bucket:
            self._read_buckets.pop(workspace_id, None)

    @staticmethod
    def _trim_read_bucket(bucket: _ReadBucket) -> None:
        while sum(len(cached.logs) for cached in bucket.ranges) > MAX_ROWS_PER_WORKSPACE:
            remaining = TRIM_ROWS
            while remaining > 0 and bucket.ranges:
                cached = bucket.ranges[0]
                if not cached.logs:
                    bucket.ranges.pop(0)
                    continue
                cut = min(remaining, len(cached.logs))
                boundary = cached.logs[cut - 1].created_at
                while cut < len(cached.logs) and cached.logs[cut].created_at == boundary:
                    cut += 1
                cached.logs = cached.logs[cut:]
                remaining -= cut
                if cached.logs:
                    cached.from_ = cached.logs[0].created_at
                else:
                    bucket.ranges.pop(0)

    async def _fetch_db(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        from_: datetime | None,
        to: datetime | None,
    ) -> list[entity.UsageLog]:
        statement = select(UsageLogTable).where(UsageLogTable.workspace_id == workspace_id)
        if from_ is not None:
            statement = statement.where(UsageLogTable.created_at >= from_)
        if to is not None:
            statement = statement.where(UsageLogTable.created_at < to)
        statement = statement.order_by(
            UsageLogTable.created_at.asc(), UsageLogTable.usage_id.asc()
        )
        rows = (await db.execute(statement)).scalars().all()
        return [_to_entity(row) for row in rows]

    async def flush_all(self) -> None:
        async with self._flush_lock:
            for workspace_id in list(self._write_buckets):
                await self._flush_workspace_locked(workspace_id)

    async def _flush_workspace(self, workspace_id: uuid.UUID) -> None:
        async with self._flush_lock:
            await self._flush_workspace_locked(workspace_id)

    async def _flush_workspace_locked(self, workspace_id: uuid.UUID) -> None:
        bucket = self._write_buckets.get(workspace_id)
        if bucket is None:
            return
        while bucket.logs:
            chunk = bucket.logs[:FLUSH_CHUNK_SIZE]
            try:
                async with AsyncSessionLocal() as db:
                    db.add_all(
                        [UsageLogTable.model_validate(log.model_dump()) for log in chunk]
                    )
                    await db.commit()
            except Exception:  # noqa: BLE001
                logger.exception(
                    "usage log flush failed",
                    extra={"workspace_id": str(workspace_id), "rows": len(chunk)},
                )
                break
            del bucket.logs[: len(chunk)]
            self._generation[workspace_id] = self._generation.get(workspace_id, 0) + 1
            self._invalidate_read_overlap(workspace_id, chunk)
        if not bucket.logs:
            self._write_buckets.pop(workspace_id, None)

    def _invalidate_read_overlap(
        self, workspace_id: uuid.UUID, flushed: list[entity.UsageLog]
    ) -> None:
        bucket = self._read_buckets.get(workspace_id)
        if bucket is None:
            return
        bucket.ranges = [
            cached
            for cached in bucket.ranges
            if not any(cached.from_ <= log.created_at < cached.to for log in flushed)
        ]
        if not bucket.ranges:
            self._read_buckets.pop(workspace_id, None)

    async def delete_workspace(self, db: AsyncSession, workspace_id: uuid.UUID) -> None:
        async with self._flush_lock:
            self._generation[workspace_id] = self._generation.get(workspace_id, 0) + 1
            self._write_buckets.pop(workspace_id, None)
            self._read_buckets.pop(workspace_id, None)
            await usage_log_repository.delete(db, workspace_id=workspace_id)

    async def flush_loop(self) -> None:
        while True:
            await asyncio.sleep(FLUSH_INTERVAL_SECONDS)
            try:
                await self.flush_all()
            except Exception:  # noqa: BLE001
                logger.exception("usage log flush loop failed")


usage_engine = UsageEngine()
