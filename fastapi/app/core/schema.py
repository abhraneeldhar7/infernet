import uuid
from datetime import datetime
from decimal import Decimal
from enum import StrEnum
from typing import Annotated

from pydantic import ConfigDict, EmailStr, PlainSerializer
from sqlalchemy import ARRAY, BigInteger, Boolean, Column, DateTime, ForeignKey, Numeric, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.types import TypeDecorator
from sqlmodel import Field, SQLModel

from utils.helpers import utcnow

NumericFloat = Annotated[
    Decimal,
    PlainSerializer(lambda v: float(v), return_type=float, when_used="json"),
]


class CardInference(SQLModel):
    provider_id: uuid.UUID
    model_id: str


class CardInferenceList(TypeDecorator):
    impl = JSONB
    cache_ok = True

    # python -> database
    def process_bind_param(self, value, dialect):
        if not value:
            return []
        return [
            item.model_dump(mode="json")
            if isinstance(item, CardInference)
            else CardInference.model_validate(item).model_dump(mode="json")
            for item in value
        ]

    # database -> python
    def process_result_value(self, value, dialect):
        if not value:
            return []
        return [CardInference.model_validate(item) for item in value]


class User(SQLModel, table=True):
    __tablename__ = "users"

    user_id: str = Field(sa_column=Column(String(255), primary_key=True))
    email: EmailStr = Field(sa_column=Column(String(320)))
    name: str = Field(sa_column=Column(String(160), nullable=False))
    avatar_url: str | None = Field(default=None, sa_column=Column(Text))
    created_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))


class WorkspaceMemberRole(StrEnum):
    OWNER = "owner"
    ADMIN = "admin"
    MEMBER = "member"


class WorkspaceType(StrEnum):
    PERSONAL = "personal"
    SHARED = "shared"


class Workspace(SQLModel, table=True):
    __tablename__ = "workspaces"

    workspace_id: uuid.UUID = Field(default_factory=uuid.uuid4, sa_column=Column(UUID(as_uuid=True), primary_key=True))
    name: str = Field(sa_column=Column(String(80)))
    type: WorkspaceType = Field(
        default=WorkspaceType.PERSONAL,
        sa_column=Column(String(16), nullable=False, default=WorkspaceType.PERSONAL),
    )
    logo_url: str | None = Field(default=None, sa_column=Column(Text, nullable=True, default=None))
    created_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))
    updated_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))


class WorkspaceMember(SQLModel, table=True):
    __tablename__ = "workspace_members"

    workspace_id: uuid.UUID = Field(
        sa_column=Column(
            UUID(as_uuid=True), ForeignKey("workspaces.workspace_id", ondelete="CASCADE"), primary_key=True
        ),
    )
    user_id: str = Field(
        sa_column=Column(
            String(255), ForeignKey("users.user_id", ondelete="CASCADE"), index=True, primary_key=True
        ),
    )
    role: WorkspaceMemberRole = Field(default=WorkspaceMemberRole.MEMBER, sa_column=Column(String(16)))
    created_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))
    updated_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))


class WorkspaceMemberDetails(SQLModel):
    user: User
    role: WorkspaceMemberRole
    created_at: datetime


class UserProvider(SQLModel, table=True):
    __tablename__ = "user_providers"

    provider_id: uuid.UUID = Field(default_factory=uuid.uuid4, sa_column=Column(UUID(as_uuid=True), primary_key=True))
    workspace_id: uuid.UUID = Field(
        sa_column=Column(UUID(as_uuid=True), ForeignKey("workspaces.workspace_id", ondelete="CASCADE"), index=True)
    )
    owner_id: str = Field(sa_column=Column(String(255), ForeignKey("users.user_id", ondelete="CASCADE"), index=True))
    provider_key: str = Field(sa_column=Column(String(40)))
    name: str = Field(sa_column=Column(String(80), nullable=False))
    encrypted_key: str | None = Field(default=None, sa_column=Column(Text))
    created_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))
    updated_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))


class Model(SQLModel, table=True):
    __tablename__ = "models"

    provider_key: str = Field(sa_column=Column(String(40), primary_key=True))
    model_id: str = Field(sa_column=Column(String(200), primary_key=True))
    display_name: str = Field(sa_column=Column(String(200), nullable=False))
    model_type: str = Field(default="chat", sa_column=Column(String(20), nullable=False))
    context_window: int | None = Field(default=None, sa_column=Column(BigInteger))
    max_output_tokens: int | None = Field(default=None, sa_column=Column(BigInteger))
    output_modalities: list[str] = Field(default=["text"], sa_column=Column(ARRAY(String(20)), default=["text"], nullable=False))
    input_modalities: list[str] = Field(default=["text"], sa_column=Column(ARRAY(String(20)), default=["text"], nullable=False))
    supports_streaming: bool = Field(default=True)
    supports_tools: bool = Field(default=False)
    is_deprecated: bool = Field(default=False)
    input_per_1m: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8), nullable=False))
    output_per_1m: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8), nullable=False))
    cached_input_per_1m: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8), nullable=False))
    cache_write_per_1m: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8), nullable=False))
    reasoning_per_1m: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8), nullable=False))
    audio_input_token_per_1m: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8), nullable=False))
    audio_output_token_per_1m: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8), nullable=False))
    image_input_token_per_1m: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8), nullable=False))
    image_output_token_per_1m: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8), nullable=False))
    image_per_unit: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8), nullable=False))
    audio_per_second: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8), nullable=False))
    video_per_second: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8), nullable=False))
    per_request: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8), nullable=False))
    last_synced_price_at: datetime | None = Field(default=None, sa_column=Column(DateTime(timezone=True)))
    indexed_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))
    created_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))


class CardStatus(StrEnum):
    ACTIVE = "active"
    PAUSED = "paused"


class TokenLimitWindow(StrEnum):
    DAY = "day"
    MONTH = "month"


class Card(SQLModel, table=True):
    model_config = ConfigDict(use_enum_values=True)
    __tablename__ = "cards"

    card_id: uuid.UUID = Field(default_factory=uuid.uuid4, sa_column=Column(UUID(as_uuid=True), primary_key=True))
    workspace_id: uuid.UUID = Field(
        sa_column=Column(UUID(as_uuid=True), ForeignKey("workspaces.workspace_id", ondelete="CASCADE"), index=True)
    )
    owner_id: str = Field(sa_column=Column(String(255), ForeignKey("users.user_id", ondelete="CASCADE")))
    name: str = Field(sa_column=Column(String(80)))
    inference: list[CardInference] = Field(
        default_factory=list,
        sa_column=Column(CardInferenceList, nullable=False),
    )
    status: CardStatus = Field(default=CardStatus.ACTIVE, sa_column=Column(String(16)))
    key_hash: str = Field(sa_column=Column(String(128), unique=True))
    token_limit: int | None = Field(default=None, sa_column=Column(BigInteger))
    token_limit_window: TokenLimitWindow | None = Field(default=None, sa_column=Column(String(16)))
    created_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))
    updated_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))



class UsageStatus(StrEnum):
    OK = "ok"
    ERROR = "error"
    ABORTED = "aborted"
    LIMIT_BLOCKED = "limit_blocked"


class CostSource(StrEnum):
    CALCULATED = "calculated"
    REPORTED = "reported"
    UNPRICED = "unpriced"


class UsageLog(SQLModel, table=True):
    model_config = ConfigDict(use_enum_values=True)
    __tablename__ = "usage_logs"

    usage_id: uuid.UUID = Field(default_factory=uuid.uuid4, sa_column=Column(UUID(as_uuid=True), primary_key=True))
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
    audio_input_tokens: int = Field(default=0, sa_column=Column(BigInteger))
    audio_output_tokens: int = Field(default=0, sa_column=Column(BigInteger))
    image_input_tokens: int = Field(default=0, sa_column=Column(BigInteger))
    image_output_tokens: int = Field(default=0, sa_column=Column(BigInteger))
    image_count: int = Field(default=0, sa_column=Column(BigInteger))
    audio_seconds: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8)))
    video_seconds: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8)))
    request_count: int = Field(default=0, sa_column=Column(BigInteger))
    total_tokens: int = Field(default=0, sa_column=Column(BigInteger))
    cost_usd: NumericFloat = Field(default=0, sa_column=Column(Numeric(18, 8)))
    cost_source: CostSource = Field(default=CostSource.CALCULATED, sa_column=Column(String(16)))
    latency_ms: int | None = None
    created_at: datetime = Field(
        default_factory=utcnow, sa_column=Column(DateTime(timezone=True), index=True, nullable=False)
    )


class InboxScope(StrEnum):
    USER = "user"
    WORKSPACE = "workspace"


class InboxKind(StrEnum):
    NOTIFICATION = "notification"
    ALERT = "alert"


class InboxItem(SQLModel, table=True):
    model_config = ConfigDict(use_enum_values=True)
    __tablename__ = "inbox_items"

    inbox_id: uuid.UUID = Field(default_factory=uuid.uuid4, sa_column=Column(UUID(as_uuid=True), primary_key=True))
    scope: InboxScope = Field(sa_column=Column(String(16), nullable=False, index=True))
    kind: InboxKind = Field(sa_column=Column(String(16), nullable=False))
    title: str = Field(sa_column=Column(String(200), nullable=False))
    content: str = Field(sa_column=Column(Text, nullable=False))
    user_id: str | None = Field(
        default=None,
        sa_column=Column(String(255), ForeignKey("users.user_id", ondelete="CASCADE"), nullable=True, index=True),
    )
    workspace_id: uuid.UUID | None = Field(
        default=None,
        sa_column=Column(
            UUID(as_uuid=True),
            ForeignKey("workspaces.workspace_id", ondelete="CASCADE"),
            nullable=True,
            index=True,
        ),
    )
    seen: bool = Field(default=False, sa_column=Column(Boolean, nullable=False, default=False))
    created_at: datetime = Field(
        default_factory=utcnow, sa_column=Column(DateTime(timezone=True), index=True, nullable=False)
    )


class SystemLogEntity(StrEnum):
    USER = "user"
    WORKSPACE = "workspace"
    CARD = "card"
    PROVIDER = "provider"
    MODEL = "model"
    PRICE = "price"


class SystemLog(SQLModel, table=True):
    __tablename__ = "system_logs"

    log_id: uuid.UUID = Field(default_factory=uuid.uuid4, sa_column=Column(UUID(as_uuid=True), primary_key=True))
    workspace_id: uuid.UUID = Field(
        sa_column=Column(UUID(as_uuid=True), ForeignKey("workspaces.workspace_id", ondelete="CASCADE"), index=True)
    )
    actor_id: str | None = Field(
        default=None,
        sa_column=Column(
            String(255), ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True
        ),
    )
    entity_type: SystemLogEntity = Field(sa_column=Column(String(40), index=True))
    entity_id: uuid.UUID = Field(sa_column=Column(UUID(as_uuid=True), index=True))
    action: str = Field(sa_column=Column(String(40)))
    created_at: datetime = Field(default_factory=utcnow, sa_column=Column(DateTime(timezone=True)))
