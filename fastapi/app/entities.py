import uuid
from datetime import datetime, timezone
from enum import StrEnum

from pydantic import EmailStr
from sqlalchemy import BigInteger, Column, DateTime, ForeignKey, Numeric, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlmodel import Field, SQLModel


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(SQLModel, table=True):
    __tablename__ = "users"

    user_id: uuid.UUID = Field(default_factory=uuid.uuid4, sa_column=Column(UUID(as_uuid=True), primary_key=True))
    clerk_user_id: str = Field(sa_column=Column(String(255), unique=True))
    email: EmailStr = Field(sa_column=Column(String(320)))
    name: str | None = Field(default=None, sa_column=Column(String(160)))
    created_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))


class WorkspaceMemberRole(StrEnum):
    OWNER = "owner"
    ADMIN = "admin"
    MEMBER = "member"


class Workspace(SQLModel, table=True):
    __tablename__ = "workspaces"

    workspace_id: uuid.UUID = Field(default_factory=uuid.uuid4, sa_column=Column(UUID(as_uuid=True), primary_key=True))
    owner_id: uuid.UUID = Field(
        sa_column=Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"), index=True)
    )
    name: str = Field(sa_column=Column(String(80)))
    created_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))
    updated_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))


class WorkspaceMember(SQLModel, table=True):
    __tablename__ = "workspace_members"

    workspace_id: uuid.UUID = Field(
        sa_column=Column(
            UUID(as_uuid=True), ForeignKey("workspaces.workspace_id", ondelete="CASCADE"), primary_key=True
        ),
    )
    user_id: uuid.UUID = Field(
        sa_column=Column(
            UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"), index=True, primary_key=True
        ),
    )
    role: WorkspaceMemberRole = Field(default=WorkspaceMemberRole.MEMBER, sa_column=Column(String(16)))
    created_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))


class UserProvider(SQLModel, table=True):
    __tablename__ = "user_providers"

    provider_id: uuid.UUID = Field(default_factory=uuid.uuid4, sa_column=Column(UUID(as_uuid=True), primary_key=True))
    workspace_id: uuid.UUID = Field(
        sa_column=Column(UUID(as_uuid=True), ForeignKey("workspaces.workspace_id", ondelete="CASCADE"), index=True)
    )
    provider_key: str = Field(sa_column=Column(String(40)))
    name: str | None = Field(default=None, sa_column=Column(String(80)))
    encrypted_key: str = Field(sa_column=Column(Text))
    created_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))
    updated_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))


class Model(SQLModel, table=True):
    __tablename__ = "models"

    model_id: str = Field(sa_column=Column(String(200), primary_key=True))
    user_provider_id: uuid.UUID = Field(
        sa_column=Column(
            UUID(as_uuid=True),
            ForeignKey("user_providers.provider_id", ondelete="CASCADE"),
            index=True,
            primary_key=True,
        ),
    )
    provider_key: str = Field(sa_column=Column(String(40), index=True))
    display_name: str | None = Field(default=None, sa_column=Column(String(200)))
    context_window: int | None = Field(default=None, sa_column=Column(BigInteger))
    max_output_tokens: int | None = Field(default=None, sa_column=Column(BigInteger))
    output_modalities: str = Field(default="text", sa_column=Column(String(80)))
    supports_streaming: bool = Field(default=True)
    supports_tools: bool = Field(default=False)
    is_deprecated: bool = Field(default=False)
    indexed_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))
    created_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))


class CardStatus(StrEnum):
    ACTIVE = "active"
    PAUSED = "paused"


class Card(SQLModel, table=True):
    __tablename__ = "cards"

    card_id: uuid.UUID = Field(default_factory=uuid.uuid4, sa_column=Column(UUID(as_uuid=True), primary_key=True))
    workspace_id: uuid.UUID = Field(
        sa_column=Column(UUID(as_uuid=True), ForeignKey("workspaces.workspace_id", ondelete="CASCADE"), index=True)
    )
    owner_id: uuid.UUID = Field(sa_column=Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE")))
    provider_id: uuid.UUID = Field(
        sa_column=Column(UUID(as_uuid=True), ForeignKey("user_providers.provider_id", ondelete="CASCADE"), index=True)
    )
    name: str = Field(sa_column=Column(String(80)))
    model_id: str | None = Field(default=None, sa_column=Column(String(200)))
    status: CardStatus = Field(default=CardStatus.ACTIVE, sa_column=Column(String(16)))
    key_hash: str = Field(sa_column=Column(String(128), unique=True))
    token_quota_daily: int | None = Field(default=None, sa_column=Column(BigInteger))
    token_quota_monthly: int | None = Field(default=None, sa_column=Column(BigInteger))
    max_output_tokens: int | None = Field(default=None, sa_column=Column(BigInteger))
    soft_threshold_pct: int = Field(default=80)
    reserved_tokens: int = Field(default=0, sa_column=Column(BigInteger))
    reserved_at: datetime | None = Field(default=None, sa_column=Column(DateTime(timezone=True)))
    created_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))
    updated_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))


class ModelPrice(SQLModel, table=True):
    __tablename__ = "model_prices"

    provider_key: str = Field(sa_column=Column(String(40), primary_key=True))
    model_id: str = Field(sa_column=Column(String(200), primary_key=True))
    match_key: str = Field(sa_column=Column(String(200), index=True))
    input_per_1m: float = Field(default=0, sa_column=Column(Numeric(18, 8)))
    output_per_1m: float = Field(default=0, sa_column=Column(Numeric(18, 8)))
    cached_input_per_1m: float = Field(default=0, sa_column=Column(Numeric(18, 8)))
    cache_write_per_1m: float = Field(default=0, sa_column=Column(Numeric(18, 8)))
    reasoning_per_1m: float | None = Field(default=None, sa_column=Column(Numeric(18, 8)))
    context_window: int | None = Field(default=None, sa_column=Column(BigInteger))
    max_output_tokens: int | None = Field(default=None, sa_column=Column(BigInteger))
    source: str = Field(default="litellm", sa_column=Column(String(40)))
    last_synced_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))


class UsageStatus(StrEnum):
    OK = "ok"
    ERROR = "error"
    ABORTED = "aborted"
    LIMIT_BLOCKED = "limit_blocked"


class CostSource(StrEnum):
    CALCULATED = "calculated"
    UNPRICED = "unpriced"


class UsageLog(SQLModel, table=True):
    __tablename__ = "usage_logs"

    usage_id: uuid.UUID = Field(default_factory=uuid.uuid4, sa_column=Column(UUID(as_uuid=True), primary_key=True))
    request_id: str = Field(sa_column=Column(String(80), unique=True))
    workspace_id: uuid.UUID = Field(
        sa_column=Column(UUID(as_uuid=True), ForeignKey("workspaces.workspace_id", ondelete="CASCADE"), index=True)
    )
    card_id: uuid.UUID = Field(
        sa_column=Column(UUID(as_uuid=True), ForeignKey("cards.card_id", ondelete="CASCADE"), index=True)
    )
    provider_id: uuid.UUID = Field(
        sa_column=Column(UUID(as_uuid=True), ForeignKey("user_providers.provider_id", ondelete="CASCADE"))
    )
    model_id: str = Field(sa_column=Column(String(200), index=True))
    status: UsageStatus = Field(default=UsageStatus.OK, sa_column=Column(String(16)))
    http_status: int | None = None
    error_code: str | None = Field(default=None, sa_column=Column(String(80)))
    finish_reason: str | None = Field(default=None, sa_column=Column(String(40)))
    streamed: bool = Field(default=False)
    input_tokens: int = Field(default=0, sa_column=Column(BigInteger))
    output_tokens: int = Field(default=0, sa_column=Column(BigInteger))
    cached_input_tokens: int = Field(default=0, sa_column=Column(BigInteger))
    reasoning_tokens: int = Field(default=0, sa_column=Column(BigInteger))
    cache_write_tokens: int = Field(default=0, sa_column=Column(BigInteger))
    total_tokens: int = Field(default=0, sa_column=Column(BigInteger))
    price_snapshot: str | None = Field(default=None, sa_column=Column(Text))
    cost_usd: float = Field(default=0, sa_column=Column(Numeric(18, 8)))
    cost_source: CostSource = Field(default=CostSource.CALCULATED, sa_column=Column(String(16)))
    latency_ms: int | None = None
    ttft_ms: int | None = None
    created_at: datetime = Field(
        default_factory=utcnow, sa_column=Column(DateTime(timezone=True), index=True, nullable=False)
    )


class SystemLog(SQLModel, table=True):
    __tablename__ = "system_logs"

    log_id: uuid.UUID = Field(default_factory=uuid.uuid4, sa_column=Column(UUID(as_uuid=True), primary_key=True))
    workspace_id: uuid.UUID = Field(
        sa_column=Column(UUID(as_uuid=True), ForeignKey("workspaces.workspace_id", ondelete="CASCADE"), index=True)
    )
    actor_id: uuid.UUID | None = Field(
        default=None,
        sa_column=Column(
            UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True
        ),
    )
    entity_type: str = Field(sa_column=Column(String(40), index=True))
    entity_id: uuid.UUID = Field(sa_column=Column(UUID(as_uuid=True), index=True))
    action: str = Field(sa_column=Column(String(40)))
    changes: str | None = Field(default=None, sa_column=Column(Text))
    created_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))
