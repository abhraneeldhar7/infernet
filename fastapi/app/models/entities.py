"""pydantic models, single source of truth for persistence and api.

one class per entity. fields are snake_case and match the table columns
exactly, with case sensitive validation so "users" never silently becomes
"Users". the sqlalchemy tables in app/models/tables.py are generated from
these models in model.py.
"""
import uuid
from datetime import datetime, timezone
from enum import StrEnum
from typing import ClassVar

from pydantic import BaseModel, ConfigDict, EmailStr, Field


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_uuid() -> uuid.UUID:
    return uuid.uuid4()


class BaseEntity(BaseModel):
    """shared config for every persisted model"""

    model_config = ConfigDict(
        from_attributes=True,
        validate_assignment=True,
        str_strip_whitespace=True,
        case_sensitive=True,
        extra="forbid",
    )

    table_name: ClassVar[str]
    columns: ClassVar[tuple[str, ...]]


class User(BaseEntity):
    table_name: ClassVar[str] = "users"
    columns: ClassVar[tuple[str, ...]] = ("user_id", "clerk_user_id", "email", "name", "created_at")

    user_id: uuid.UUID = Field(default_factory=new_uuid)
    clerk_user_id: str = Field(min_length=1)
    email: EmailStr
    name: str | None = None
    created_at: datetime = Field(default_factory=utcnow)


class Workspace(BaseEntity):
    table_name: ClassVar[str] = "workspaces"
    columns: ClassVar[tuple[str, ...]] = (
        "workspace_id",
        "name",
        "owner_id",
        "created_at",
        "updated_at",
    )

    workspace_id: uuid.UUID = Field(default_factory=new_uuid)
    name: str = Field(min_length=1, max_length=80)
    owner_id: uuid.UUID
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)


class WorkspaceMemberRole(StrEnum):
    OWNER = "owner"
    ADMIN = "admin"
    MEMBER = "member"


class WorkspaceMember(BaseEntity):
    """who can see a workspace. one row per user per workspace.

    the list of workspaces a user can open is read from here, never from
    workspaces.owner_id. owner_id stays on the workspace as the record of who
    created it, access always comes from this table.
    """

    table_name: ClassVar[str] = "workspace_members"
    columns: ClassVar[tuple[str, ...]] = (
        "workspace_id",
        "user_id",
        "role",
        "created_at",
    )

    workspace_id: uuid.UUID
    user_id: uuid.UUID
    role: WorkspaceMemberRole = WorkspaceMemberRole.MEMBER
    created_at: datetime = Field(default_factory=utcnow)

class UserProvider(BaseEntity):
    """one connected provider account.

    several per workspace are allowed, a claude subscription and a claude api
    key are two separate rows. the name field is what tells them apart.

    encrypted_key is a plain string here. encryption and decryption live in the
    service layer, the database never sees plaintext.
    """

    table_name: ClassVar[str] = "user_providers"
    columns: ClassVar[tuple[str, ...]] = (
        "provider_id",
        "workspace_id",
        "provider_key",
        "name",
        "encrypted_key",
        "created_at",
        "updated_at",
    )

    provider_id: uuid.UUID = Field(default_factory=new_uuid)
    workspace_id: uuid.UUID
    provider_key: str = Field(min_length=1, max_length=40)
    name: str | None = Field(default=None, max_length=80)
    encrypted_key: str = Field(min_length=1)
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)


class Model(BaseEntity):
    """scraped index of what each connected provider account offers.

    only facts the provider itself reported live here. prices stay in
    model_prices and are joined by match_key, so there is one copy of a rate.
    context_window and max_output_tokens are copied because they are enforced
    on the request path and the provider list is the most current source.
    """

    table_name: ClassVar[str] = "models"
    columns: ClassVar[tuple[str, ...]] = (
        "model_id",
        "provider_key",
        "user_provider_id",
        "display_name",
        "context_window",
        "max_output_tokens",
        "output_modalities",
        "supports_streaming",
        "supports_tools",
        "is_deprecated",
        "indexed_at",
        "created_at",
    )

    model_id: str = Field(min_length=1, max_length=200)
    provider_key: str = Field(min_length=1, max_length=40)
    user_provider_id: uuid.UUID
    # what the provider calls this model in its own dashboard. falls back to the id.
    display_name: str | None = Field(default=None, max_length=200)
    # input token limit. None means the provider did not say and no price row filled it in.
    context_window: int | None = None
    max_output_tokens: int | None = None
    # "text", "image", "audio", "embedding". text only is the default we assume.
    output_modalities: str = Field(default="text", max_length=80)
    supports_streaming: bool = True
    supports_tools: bool = False
    is_deprecated: bool = False
    # when this row was last confirmed by the provider, separate from when it was first seen
    indexed_at: datetime = Field(default_factory=utcnow)
    created_at: datetime = Field(default_factory=utcnow)


class CardStatus(StrEnum):
    ACTIVE = "active"
    PAUSED = "paused"


class Card(BaseEntity):
    """a virtual key an app uses. one provider account.

    model_id is optional. the request may name its own model, and the card
    model wins when it has one. limits are counted in tokens, never in money.
    the usd figure a user types at creation is converted to a token quota once
    and only the tokens are stored.
    """

    table_name: ClassVar[str] = "cards"
    columns: ClassVar[tuple[str, ...]] = (
        "card_id",
        "workspace_id",
        "owner_id",
        "name",
        "provider_id",
        "model_id",
        "status",
        "key_hash",
        "token_quota_daily",
        "token_quota_monthly",
        "max_output_tokens",
        "soft_threshold_pct",
        "reserved_tokens",
        "reserved_at",
        "created_at",
        "updated_at",
    )

    card_id: uuid.UUID = Field(default_factory=new_uuid)
    workspace_id: uuid.UUID
    owner_id: uuid.UUID
    name: str = Field(min_length=1, max_length=80)
    provider_id: uuid.UUID
    model_id: str | None = Field(default=None, max_length=200)
    status: CardStatus = CardStatus.ACTIVE
    key_hash: str = Field(min_length=1, max_length=128)
    token_quota_daily: int | None = None
    token_quota_monthly: int | None = None
    max_output_tokens: int | None = None
    soft_threshold_pct: int = 80
    reserved_tokens: int = 0
    reserved_at: datetime | None = None
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)


class ModelPrice(BaseEntity):
    """the rate card. one row per model, written by the daily litellm sync.

    match_key is the normalized lookup form and is resolved at sync time, never
    on the request path. manual rows are never overwritten by the sync.
    """

    table_name: ClassVar[str] = "model_prices"
    columns: ClassVar[tuple[str, ...]] = (
        "provider_key",
        "model_id",
        "match_key",
        "input_per_1m",
        "output_per_1m",
        "cached_input_per_1m",
        "cache_write_per_1m",
        "reasoning_per_1m",
        "context_window",
        "max_output_tokens",
        "source",
        "last_synced_at",
    )

    provider_key: str = Field(min_length=1, max_length=40)
    model_id: str = Field(min_length=1, max_length=200)
    match_key: str = Field(min_length=1, max_length=200)
    input_per_1m: float = 0.0
    output_per_1m: float = 0.0
    cached_input_per_1m: float = 0.0
    cache_write_per_1m: float = 0.0
    reasoning_per_1m: float | None = None
    context_window: int | None = None
    max_output_tokens: int | None = None
    source: str = "litellm"
    last_synced_at: datetime = Field(default_factory=utcnow)


class UsageStatus(StrEnum):
    OK = "ok"
    ERROR = "error"
    ABORTED = "aborted"
    LIMIT_BLOCKED = "limit_blocked"


class CostSource(StrEnum):
    CALCULATED = "calculated"
    UNPRICED = "unpriced"


class UsageLog(BaseEntity):
    """one row per gateway request. append only, never updated.

    no prompt text and no response text, ever. price_rate_snapshot freezes the
    rates used so a stored cost can be re-derived after prices move.
    """

    table_name: ClassVar[str] = "usage_logs"
    columns: ClassVar[tuple[str, ...]] = (
        "usage_id",
        "request_id",
        "workspace_id",
        "card_id",
        "provider_id",
        "model_id",
        "status",
        "http_status",
        "error_code",
        "finish_reason",
        "streamed",
        "input_tokens",
        "output_tokens",
        "cached_input_tokens",
        "reasoning_tokens",
        "cache_write_tokens",
        "total_tokens",
        "price_snapshot",
        "cost_usd",
        "cost_source",
        "latency_ms",
        "ttft_ms",
        "created_at",
    )

    usage_id: uuid.UUID = Field(default_factory=new_uuid)
    request_id: str = Field(min_length=1, max_length=80)
    workspace_id: uuid.UUID
    card_id: uuid.UUID
    provider_id: uuid.UUID
    model_id: str = Field(min_length=1, max_length=200)
    status: UsageStatus = UsageStatus.OK
    http_status: int | None = None
    error_code: str | None = Field(default=None, max_length=80)
    finish_reason: str | None = Field(default=None, max_length=40)
    streamed: bool = False
    input_tokens: int = 0
    output_tokens: int = 0
    cached_input_tokens: int = 0
    reasoning_tokens: int = 0
    cache_write_tokens: int = 0
    total_tokens: int = 0
    price_snapshot: str | None = None
    cost_usd: float = 0.0
    cost_source: CostSource = CostSource.CALCULATED
    latency_ms: int | None = None
    ttft_ms: int | None = None
    created_at: datetime = Field(default_factory=utcnow)


class SystemLog(BaseEntity):
    """who changed what. kept forever, secrets are never inside changes."""

    table_name: ClassVar[str] = "system_logs"
    columns: ClassVar[tuple[str, ...]] = (
        "log_id",
        "workspace_id",
        "actor_id",
        "entity_type",
        "entity_id",
        "action",
        "changes",
        "created_at",
    )

    log_id: uuid.UUID = Field(default_factory=new_uuid)
    workspace_id: uuid.UUID
    actor_id: uuid.UUID | None = None
    entity_type: str = Field(min_length=1, max_length=40)
    entity_id: uuid.UUID
    action: str = Field(min_length=1, max_length=40)
    changes: str | None = None
    created_at: datetime = Field(default_factory=utcnow)


TABLES: tuple[type[BaseEntity], ...] = (
    User,
    Workspace,
    WorkspaceMember,
    UserProvider,
    Model,
    Card,
    ModelPrice,
    UsageLog,
    SystemLog,
)
