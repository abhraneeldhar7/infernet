import uuid

from sqlalchemy import ARRAY, Column, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.types import TypeDecorator
from sqlmodel import Field

from app.core import entity
from app.core.entity import (
    CardStatus,
    CostSource,
    InboxKind,
    InboxScope,
    ProviderStatus,
    SystemLogEntity,
    TokenLimitWindow,
    UsageStatus,
    WorkspaceMemberRole,
    WorkspaceType,
)


class CardInferenceList(TypeDecorator):
    impl = JSONB
    cache_ok = True

    # python -> database
    def process_bind_param(self, value, dialect):
        if not value:
            return []
        return [
            item.model_dump(mode="json")
            if isinstance(item, entity.CardInference)
            else entity.CardInference.model_validate(item).model_dump(mode="json")
            for item in value
        ]

    # database -> python
    def process_result_value(self, value, dialect):
        if not value:
            return []
        return [entity.CardInference.model_validate(item) for item in value]


class UserTable(entity.User, table=True):
    __tablename__ = "users"

    user_id: str = Field(primary_key=True)


class WorkspaceTable(entity.Workspace, table=True):
    __tablename__ = "workspaces"

    workspace_id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    type: WorkspaceType = Field(default=WorkspaceType.PERSONAL, sa_type=String(16))


class WorkspaceMemberTable(entity.WorkspaceMember, table=True):
    __tablename__ = "workspace_members"

    workspace_id: uuid.UUID = Field(
        primary_key=True,
        foreign_key="workspaces.workspace_id",
        ondelete="CASCADE",
    )
    user_id: str = Field(
        primary_key=True,
        foreign_key="users.user_id",
        ondelete="CASCADE",
    )
    role: WorkspaceMemberRole = Field(default=WorkspaceMemberRole.MEMBER, sa_type=String(16))


class UserProviderTable(entity.UserProvider, table=True):
    __tablename__ = "user_providers"

    provider_id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    workspace_id: uuid.UUID = Field(foreign_key="workspaces.workspace_id", ondelete="CASCADE")
    owner_id: str = Field(foreign_key="users.user_id", ondelete="CASCADE")
    status: ProviderStatus = Field(default=ProviderStatus.ENABLED, sa_type=String(16))


class ModelTable(entity.Model, table=True):
    __tablename__ = "models"

    provider_key: str = Field(primary_key=True)
    model_id: str = Field(primary_key=True)
    output_modalities: list[str] = Field(
        default_factory=lambda: ["text"],
        sa_column=Column(ARRAY(String(20)), default=["text"], nullable=False),
    )
    input_modalities: list[str] = Field(
        default_factory=lambda: ["text"],
        sa_column=Column(ARRAY(String(20)), default=["text"], nullable=False),
    )


class CardTable(entity.Card, table=True):
    __tablename__ = "cards"

    card_id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    workspace_id: uuid.UUID = Field(foreign_key="workspaces.workspace_id", ondelete="CASCADE")
    owner_id: str = Field(foreign_key="users.user_id", ondelete="CASCADE")
    inference: list[entity.CardInference] = Field(
        default_factory=list,
        sa_column=Column(CardInferenceList, nullable=False),
    )
    key_hash: str = Field(unique=True)
    status: CardStatus = Field(default=CardStatus.ACTIVE, sa_type=String(16))
    token_limit_window: TokenLimitWindow | None = Field(default=None, sa_type=String(16))


class UsageLogTable(entity.UsageLog, table=True):
    __tablename__ = "usage_logs"

    usage_id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    workspace_id: uuid.UUID = Field(foreign_key="workspaces.workspace_id", ondelete="CASCADE")
    card_id: uuid.UUID = Field(foreign_key="cards.card_id", ondelete="CASCADE")
    provider_id: uuid.UUID = Field(foreign_key="user_providers.provider_id", ondelete="CASCADE")
    status: UsageStatus = Field(default=UsageStatus.OK, sa_type=String(16))
    cost_source: CostSource = Field(default=CostSource.CALCULATED, sa_type=String(16))


class InboxItemTable(entity.InboxItem, table=True):
    __tablename__ = "inbox_items"

    inbox_id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    scope: InboxScope = Field(sa_type=String(16))
    kind: InboxKind = Field(sa_type=String(16))
    user_id: str | None = Field(default=None, foreign_key="users.user_id", ondelete="CASCADE")
    workspace_id: uuid.UUID | None = Field(
        default=None,
        foreign_key="workspaces.workspace_id",
        ondelete="CASCADE",
    )


class SystemLogTable(entity.SystemLog, table=True):
    __tablename__ = "system_logs"

    log_id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    workspace_id: uuid.UUID = Field(foreign_key="workspaces.workspace_id", ondelete="CASCADE")
    actor_id: str | None = Field(
        default=None,
        foreign_key="users.user_id",
    )
    entity_type: SystemLogEntity = Field(sa_type=String(40))
