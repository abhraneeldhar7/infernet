import uuid
from datetime import datetime
from decimal import Decimal
from enum import StrEnum
from typing import Annotated

from pydantic import ConfigDict, EmailStr, PlainSerializer
from sqlmodel import Field, SQLModel

from utils.helpers import utcnow

class User(SQLModel):
    user_id: str
    email: EmailStr
    name: str
    avatar_url: str | None = None
    created_at: datetime = Field(default_factory=utcnow)



class WorkspaceType(StrEnum):
    PERSONAL = "personal"
    SHARED = "shared"

class Workspace(SQLModel):
    workspace_id: uuid.UUID = Field(default_factory=uuid.uuid4)
    name: str
    type: WorkspaceType = WorkspaceType.PERSONAL
    logo_url: str | None = None
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)



class WorkspaceMemberRole(StrEnum):
    OWNER = "owner"
    ADMIN = "admin"
    MEMBER = "member"

class WorkspaceMember(SQLModel):
    workspace_id: uuid.UUID
    user_id: str
    role: WorkspaceMemberRole = WorkspaceMemberRole.MEMBER
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)


class ClerkMembership(SQLModel):
    workspaceId: str
    role: WorkspaceMemberRole


class ClerkSessionClaim(SQLModel):
    membership: list[ClerkMembership] = Field(default_factory=list)
    isOnboardingComplete: bool = False



class ProviderStatus(StrEnum):
    ENABLED = "enabled"
    DISABLED = "disabled"

class UserProvider(SQLModel):
    provider_id: uuid.UUID = Field(default_factory=uuid.uuid4)
    workspace_id: uuid.UUID
    owner_id: str
    provider_key: str
    name: str
    encrypted_key: str | None = None
    status: ProviderStatus = ProviderStatus.ENABLED
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)



NumericFloat = Annotated[
    Decimal,
    PlainSerializer(lambda v: float(v), return_type=float, when_used="json"),
]

class ModelPricing(SQLModel):
    input_per_1m: NumericFloat = Field(default=Decimal(0))
    output_per_1m: NumericFloat = Field(default=Decimal(0))
    cached_input_per_1m: NumericFloat = Field(default=Decimal(0))
    cache_write_per_1m: NumericFloat = Field(default=Decimal(0))
    reasoning_per_1m: NumericFloat = Field(default=Decimal(0))
    audio_input_token_per_1m: NumericFloat = Field(default=Decimal(0))
    audio_output_token_per_1m: NumericFloat = Field(default=Decimal(0))
    image_input_token_per_1m: NumericFloat = Field(default=Decimal(0))
    image_output_token_per_1m: NumericFloat = Field(default=Decimal(0))
    image_per_unit: NumericFloat = Field(default=Decimal(0))
    audio_per_second: NumericFloat = Field(default=Decimal(0))
    video_per_second: NumericFloat = Field(default=Decimal(0))
    per_request: NumericFloat = Field(default=Decimal(0))

MODEL_PRICE_FIELDS = tuple(ModelPricing.model_fields)



class Model(ModelPricing):
    model_id: uuid.UUID = Field(default_factory=uuid.uuid4)
    provider_key: str
    model_key: str
    display_name: str
    model_type: str = "chat"
    context_window: int | None = None
    max_output_tokens: int | None = None
    output_modalities: list[str] = Field(default_factory=lambda: ["text"])
    input_modalities: list[str] = Field(default_factory=lambda: ["text"])
    supports_streaming: bool = True
    supports_tools: bool = False
    is_deprecated: bool = False
    last_synced_price_at: datetime | None = None
    indexed_at: datetime = Field(default_factory=utcnow)
    created_at: datetime = Field(default_factory=utcnow)



class InferenceMode(StrEnum):
    AUTO = "auto"
    FREE = "free"
    FIXED = "fixed"

class CardStatus(StrEnum):
    ACTIVE = "active"
    PAUSED = "paused"

class TokenLimitWindow(StrEnum):
    DAY = "day"
    MONTH = "month"

class Card(SQLModel):
    model_config = ConfigDict(use_enum_values=True)

    card_id: uuid.UUID = Field(default_factory=uuid.uuid4)
    workspace_id: uuid.UUID
    owner_id: str
    name: str
    mode: InferenceMode = InferenceMode.AUTO
    allowed_provider_ids: list[uuid.UUID] = Field(default_factory=list)
    fixed_model_ids: list[uuid.UUID] = Field(default_factory=list)
    status: CardStatus = CardStatus.ACTIVE
    key_hash: str
    token_limit: int | None = None
    token_limit_window: TokenLimitWindow | None = None
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)



class UsageStatus(StrEnum):
    OK = "ok"
    ERROR = "error"
    ABORTED = "aborted"
    LIMIT_BLOCKED = "limit_blocked"

class CostSource(StrEnum):
    CALCULATED = "calculated"
    REPORTED = "reported"
    UNPRICED = "unpriced"

class UsageLog(SQLModel):
    model_config = ConfigDict(use_enum_values=True)

    usage_id: uuid.UUID = Field(default_factory=uuid.uuid4)
    workspace_id: uuid.UUID
    card_id: uuid.UUID
    provider_id: uuid.UUID
    model_id: uuid.UUID
    status: UsageStatus = UsageStatus.OK
    http_status: int | None = None
    error_code: str | None = None
    finish_reason: str | None = None
    streamed: bool = False
    input_tokens: int = Field(default=0)
    output_tokens: int = Field(default=0)
    cached_input_tokens: int = Field(default=0)
    reasoning_tokens: int = Field(default=0)
    cache_write_tokens: int = Field(default=0)
    audio_input_tokens: int = Field(default=0)
    audio_output_tokens: int = Field(default=0)
    image_input_tokens: int = Field(default=0)
    image_output_tokens: int = Field(default=0)
    image_count: int = Field(default=0)
    audio_seconds: NumericFloat = Field(default=Decimal(0))
    video_seconds: NumericFloat = Field(default=Decimal(0))
    request_count: int = Field(default=0)
    total_tokens: int = Field(default=0)
    cost_usd: NumericFloat = Field(default=Decimal(0))
    cost_source: CostSource = CostSource.CALCULATED
    latency_ms: int | None = None
    created_at: datetime = Field(default_factory=utcnow)



class InboxScope(StrEnum):
    USER = "user"
    WORKSPACE = "workspace"

class InboxKind(StrEnum):
    NOTIFICATION = "notification"
    ALERT = "alert"

class InboxItem(SQLModel):
    model_config = ConfigDict(use_enum_values=True)

    inbox_id: uuid.UUID = Field(default_factory=uuid.uuid4)
    scope: InboxScope
    kind: InboxKind
    title: str
    content: str
    user_id: str | None = None
    workspace_id: uuid.UUID | None = None
    seen: bool = False
    created_at: datetime = Field(default_factory=utcnow)



class SystemLogEntity(StrEnum):
    USER = "user"
    WORKSPACE = "workspace"
    CARD = "card"
    PROVIDER = "provider"
    MODEL = "model"
    PRICE = "price"

class SystemLog(SQLModel):
    log_id: uuid.UUID = Field(default_factory=uuid.uuid4)
    workspace_id: uuid.UUID
    actor_id: str | None = None
    entity_type: SystemLogEntity
    entity_id: uuid.UUID
    action: str
    created_at: datetime = Field(default_factory=utcnow)