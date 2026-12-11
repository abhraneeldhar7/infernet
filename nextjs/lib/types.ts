/**
 * types mirroring the fastapi response schemas.
 * snake_case stays as is, the api is the source of truth.
 */
export type User = {
  user_id: string;
  clerk_user_id: string;
  email: string;
  name: string | null;
  created_at: string;
};

export type Workspace = {
  workspace_id: string;
  name: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
};

export type Me = {
  user: User;
  workspace: Workspace;
};

export type ProviderCatalogItem = {
  key: string;
  label: string;
  base_url: string;
  docs: string;
  note: string | null;
};

export type Provider = {
  provider_id: string;
  workspace_id: string;
  provider_key: string;
  name: string | null;
  created_at: string;
  updated_at: string;
};

export type ProviderCreateResult = {
  provider: Provider;
  models_indexed: number;
};

export type Model = {
  model_id: string;
  provider_key: string;
  user_provider_id: string;
  created_at: string;
};

export type CardStatus = "active" | "paused";

export type WorkspaceMemberRole = "owner" | "admin" | "member";

export type Card = {
  card_id: string;
  workspace_id: string;
  owner_id: string;
  name: string;
  provider_id: string;
  model_id: string | null;
  status: CardStatus;
  token_quota_daily: number | null;
  token_quota_monthly: number | null;
  max_output_tokens: number | null;
  soft_threshold_pct: number;
  created_at: string;
  updated_at: string;
};

export type CardCreateResult = {
  card: Card;
  api_key: string;
};

export type WorkspaceMember = {
  workspace_id: string;
  user_id: string;
  role: WorkspaceMemberRole;
  created_at: string;
};

export type UsageRange = "1h" | "today" | "7d" | "30d";

export type UsageSummary = {
  card_id: string;
  range: string;
  since: string;
  cost_usd: string;
  total_tokens: number;
  input_tokens: number;
  output_tokens: number;
  cached_input_tokens: number;
  reasoning_tokens: number;
  requests: number;
  remaining_tokens: number | null;
  token_quota_daily: number | null;
  token_quota_monthly: number | null;
  soft_threshold_pct: number;
};

export type Reply = {
  ok: boolean;
  detail: string | null;
};
