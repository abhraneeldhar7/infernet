"""one repository per table, named after the entity"""
from typing import ClassVar

from app.models.entities import (
    Card,
    Model,
    ModelPrice,
    SystemLog,
    UsageLog,
    User,
    UserProvider,
    Workspace,
    WorkspaceMember,
)
from app.repositories.base import Repository


class UserRepository(Repository):
    table_name: ClassVar[str] = User.table_name
    entity: ClassVar[type[User]] = User
    primary_key: ClassVar[tuple[str, ...]] = ("user_id",)


class WorkspaceRepository(Repository):
    table_name: ClassVar[str] = Workspace.table_name
    entity: ClassVar[type[Workspace]] = Workspace
    primary_key: ClassVar[tuple[str, ...]] = ("workspace_id",)


class WorkspaceMemberRepository(Repository):
    table_name: ClassVar[str] = WorkspaceMember.table_name
    entity: ClassVar[type[WorkspaceMember]] = WorkspaceMember
    primary_key: ClassVar[tuple[str, ...]] = ("workspace_id", "user_id")


class UserProviderRepository(Repository):
    table_name: ClassVar[str] = UserProvider.table_name
    entity: ClassVar[type[UserProvider]] = UserProvider
    primary_key: ClassVar[tuple[str, ...]] = ("provider_id",)


class ModelRepository(Repository):
    table_name: ClassVar[str] = Model.table_name
    entity: ClassVar[type[Model]] = Model
    primary_key: ClassVar[tuple[str, ...]] = ("model_id", "user_provider_id")


class CardRepository(Repository):
    table_name: ClassVar[str] = Card.table_name
    entity: ClassVar[type[Card]] = Card
    primary_key: ClassVar[tuple[str, ...]] = ("card_id",)


class ModelPriceRepository(Repository):
    table_name: ClassVar[str] = ModelPrice.table_name
    entity: ClassVar[type[ModelPrice]] = ModelPrice
    primary_key: ClassVar[tuple[str, ...]] = ("provider_key", "model_id")


class UsageLogRepository(Repository):
    table_name: ClassVar[str] = UsageLog.table_name
    entity: ClassVar[type[UsageLog]] = UsageLog
    primary_key: ClassVar[tuple[str, ...]] = ("usage_id",)


class SystemLogRepository(Repository):
    table_name: ClassVar[str] = SystemLog.table_name
    entity: ClassVar[type[SystemLog]] = SystemLog
    primary_key: ClassVar[tuple[str, ...]] = ("log_id",)
