"""request and response shapes for the api layer"""
import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.entities import CardStatus


class Reply(BaseModel):
    """generic body for writes that only need to confirm"""

    model_config = ConfigDict(case_sensitive=True)

    ok: bool = True
    detail: str | None = None


class UserOut(BaseModel):
    user_id: uuid.UUID
    clerk_user_id: str
    email: EmailStr
    name: str | None = None
    created_at: datetime


class WorkspaceOut(BaseModel):
    workspace_id: uuid.UUID
    name: str
    owner_id: uuid.UUID
    created_at: datetime
    updated_at: datetime


class WorkspaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    owner_id: uuid.UUID


class WorkspaceRename(BaseModel):
    name: str = Field(min_length=1, max_length=80)


class MeOut(BaseModel):
    user: UserOut
    workspace: WorkspaceOut


class ProviderCatalogItem(BaseModel):
    key: str
    label: str
    base_url: str
    docs: str
    note: str | None = None


class ProviderOut(BaseModel):
    provider_id: uuid.UUID
    workspace_id: uuid.UUID
    provider_key: str
    name: str | None = None
    created_at: datetime
    updated_at: datetime


class ProviderCreate(BaseModel):
    provider_key: str = Field(min_length=1, max_length=40)
    api_key: str = Field(min_length=8)
    name: str | None = Field(default=None, max_length=80)


class ProviderUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=80)
    api_key: str | None = Field(default=None, min_length=8)


class ProviderCreateOut(BaseModel):
    provider: ProviderOut
    models_indexed: int = 0


class ModelOut(BaseModel):
    model_id: str
    provider_key: str
    user_provider_id: uuid.UUID
    display_name: str | None = None
    context_window: int | None = None
    max_output_tokens: int | None = None
    output_modalities: str = "text"
    supports_streaming: bool = True
    supports_tools: bool = False
    is_deprecated: bool = False
    indexed_at: datetime
    created_at: datetime


class CardOut(BaseModel):
    card_id: uuid.UUID
    workspace_id: uuid.UUID
    owner_id: uuid.UUID
    name: str
    provider_id: uuid.UUID
    model_id: str | None = None
    status: CardStatus
    token_quota_daily: int | None = None
    token_quota_monthly: int | None = None
    max_output_tokens: int | None = None
    soft_threshold_pct: int = 80
    created_at: datetime
    updated_at: datetime


class CardCreate(BaseModel):
    """the limit is typed in usd and converted to tokens once, at creation.

    when no model is pinned the conversion has nothing to price against, so
    the usd amount is rejected rather than stored as a meaningless number.
    """

    name: str = Field(min_length=1, max_length=80)
    provider_id: uuid.UUID
    model_id: str | None = Field(default=None, max_length=200)
    budget_usd_daily: float | None = Field(default=None, ge=0)
    budget_usd_monthly: float | None = Field(default=None, ge=0)
    token_quota_daily: int | None = Field(default=None, ge=0)
    token_quota_monthly: int | None = Field(default=None, ge=0)
    max_output_tokens: int | None = Field(default=None, ge=0)
    soft_threshold_pct: int = Field(default=80, ge=1, le=100)


class CardUpdate(BaseModel):
    """limits can be changed in either unit. a usd change is converted against
    the card's current model, so switching models later does not rewrite it."""

    name: str | None = Field(default=None, min_length=1, max_length=80)
    status: CardStatus | None = None
    model_id: str | None = Field(default=None, max_length=200)
    budget_usd_daily: float | None = Field(default=None, ge=0)
    budget_usd_monthly: float | None = Field(default=None, ge=0)
    token_quota_daily: int | None = Field(default=None, ge=0)
    token_quota_monthly: int | None = Field(default=None, ge=0)
    max_output_tokens: int | None = Field(default=None, ge=0)
    soft_threshold_pct: int | None = Field(default=None, ge=1, le=100)


class UsageSummaryOut(BaseModel):
    card_id: uuid.UUID
    range: str
    since: datetime
    cost_usd: str
    total_tokens: int
    input_tokens: int
    output_tokens: int
    cached_input_tokens: int
    reasoning_tokens: int
    requests: int
    remaining_tokens: int | None = None
    token_quota_daily: int | None = None
    token_quota_monthly: int | None = None
    soft_threshold_pct: int = 80


class CardCreateOut(BaseModel):
    """api_key is returned exactly once, at creation"""

    card: CardOut
    api_key: str


class GatewayModel(BaseModel):
    id: str
    object: str = "model"
    created: int = 0
    owned_by: str


class GatewayModelList(BaseModel):
    object: str = "list"
    data: list[GatewayModel]


class JsonBody(BaseModel):
    """loose openai request body, validated by the provider not by us"""

    model_config = ConfigDict(extra="allow")

    model: str | None = None
    messages: list[dict[str, Any]]

    def raw(self) -> dict[str, Any]:
        return self.model_dump(exclude_none=False)
