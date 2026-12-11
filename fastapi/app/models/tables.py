"""sqlalchemy tables built from the pydantic models in app/models/entities.py

nothing here redeclares a field. each pydantic class already names its table
and lists its columns, and its field types drive the column types. this module
only adds what the api layer must never carry: primary keys, foreign keys,
unique constraints and indexes.
"""
import uuid
from datetime import datetime
from typing import Any

from pydantic import EmailStr
from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Table,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import declarative_base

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


Base = declarative_base()


TABLE_SPECS: tuple[dict[str, Any], ...] = (
    {
        "model": User,
        "primary_key": ("user_id",),
        "foreign_keys": {},
        "unique": (("clerk_user_id",),),
        "indexes": (),
    },
    {
        "model": Workspace,
        "primary_key": ("workspace_id",),
        "foreign_keys": {"owner_id": "users.user_id"},
        "unique": (),
        "indexes": (("owner_id",),),
    },
    {
        "model": WorkspaceMember,
        "primary_key": ("workspace_id", "user_id"),
        "foreign_keys": {
            "workspace_id": "workspaces.workspace_id",
            "user_id": "users.user_id",
        },
        "unique": (),
        "indexes": (("user_id",),),
    },
    {
        "model": UserProvider,
        "primary_key": ("provider_id",),
        "foreign_keys": {"workspace_id": "workspaces.workspace_id"},
        "unique": (),
        "indexes": (("workspace_id",),),
    },
    {
        "model": Model,
        "primary_key": ("model_id", "user_provider_id"),
        "foreign_keys": {"user_provider_id": "user_providers.provider_id"},
        "unique": (),
        # provider scoped lookups filter on both, workspace listing joins then
        # groups by provider, so one index on the pair serves both
        "indexes": (("user_provider_id",), ("provider_key", "model_id")),
    },
    {
        "model": Card,
        "primary_key": ("card_id",),
        "foreign_keys": {
            "workspace_id": "workspaces.workspace_id",
            "owner_id": "users.user_id",
            "provider_id": "user_providers.provider_id",
        },
        "unique": (("key_hash",),),
        "indexes": (("workspace_id",), ("provider_id",)),
    },
    {
        "model": ModelPrice,
        "primary_key": ("provider_key", "model_id"),
        "foreign_keys": {},
        "unique": (),
        "indexes": (("match_key",),),
    },
    {
        "model": UsageLog,
        "primary_key": ("usage_id",),
        "foreign_keys": {
            "workspace_id": "workspaces.workspace_id",
            "card_id": "cards.card_id",
            "provider_id": "user_providers.provider_id",
        },
        "unique": (("request_id",),),
        "indexes": (("card_id", "created_at"), ("workspace_id", "created_at"), ("model_id", "created_at")),
    },
    {
        "model": SystemLog,
        "primary_key": ("log_id",),
        "foreign_keys": {"workspace_id": "workspaces.workspace_id"},
        "unique": (),
        "indexes": (("workspace_id", "created_at"), ("entity_type", "entity_id", "created_at")),
    },
)

TYPE_FACTORIES: tuple[tuple[Any, Any], ...] = (
    (uuid.UUID, Uuid),
    (EmailStr, lambda: String(320)),
    (datetime, lambda: DateTime(timezone=True)),
    (bool, Boolean),
    (float, lambda: Numeric(18, 8)),
    (int, Integer),
    (str, String),
)

# token counters must not overflow int4. a monthly quota can exceed 2.1 billion.
BIGINT_COLUMNS: frozenset[str] = frozenset(
    {
        "token_quota_daily",
        "token_quota_monthly",
        "reserved_tokens",
        "input_tokens",
        "output_tokens",
        "cached_input_tokens",
        "reasoning_tokens",
        "cache_write_tokens",
        "total_tokens",
    }
)

# json blobs are stored as text, no shape is promised
TEXT_COLUMNS: frozenset[str] = frozenset({"price_snapshot", "changes"})


def sql_type(annotation: Any) -> Any:
    """map a pydantic field annotation to a fresh sqlalchemy type instance.
    an optional field (str | None) maps to the same type as its inner type."""
    for expected, factory in TYPE_FACTORIES:
        if annotation is expected:
            return factory()
    for expected, factory in TYPE_FACTORIES:
        if isinstance(annotation, type) and isinstance(expected, type) and issubclass(annotation, expected):
            return factory()
    args = getattr(annotation, "__args__", ())
    for arg in args:
        if arg is type(None):
            continue
        try:
            return sql_type(arg)
        except TypeError:
            continue
    raise TypeError(f"no sql type for {annotation!r}")


def column_type(name: str, annotation: Any) -> Any:
    """the sql type for one column, widened where the field alone is too narrow"""
    if name in BIGINT_COLUMNS:
        return BigInteger()
    if name in TEXT_COLUMNS:
        return Text()
    return sql_type(annotation)


def build_table(model: Any, spec: dict[str, Any]) -> Table:
    primary = set(spec["primary_key"])
    foreign = spec["foreign_keys"]

    columns = []
    for name in model.columns:
        field = model.model_fields[name]
        reference = foreign.get(name)
        columns.append(
            Column(
                name,
                column_type(name, field.annotation),
                ForeignKey(reference, ondelete="CASCADE") if reference else None,
                primary_key=name in primary,
                nullable=name not in primary and field.default is None,
            )
        )

    constraints: list[Any] = [
        UniqueConstraint(*unique_columns) for unique_columns in spec["unique"]
    ]
    constraints.extend(
        Index(f"ix_{model.table_name}_{indexed[0]}", *indexed) for indexed in spec["indexes"]
    )

    return Table(model.table_name, Base.metadata, *columns, *constraints)


TABLES: dict[str, Table] = {
    spec["model"].table_name: build_table(spec["model"], spec) for spec in TABLE_SPECS
}
