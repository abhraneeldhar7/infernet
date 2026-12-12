export type User = {
  user_id: string;
  clerk_user_id: string;
  email: string;
  name: string | null;
  created_at: string;
};

export type UpdateUserInput = {
  clerk_user_id: string;
  email: string;
  name?: string | null;
};

export type WorkspaceMemberRole = "owner" | "admin" | "member";

export type Workspace = {
  workspace_id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

export type UpdateWorkspaceInput = {
  name: string;
};

export type Provider = {
  provider_id: string;
  workspace_id: string;
  owner_id: string;
  provider_key: string;
  name: string | null;
  encrypted_key: string;
  created_at: string;
  updated_at: string;
};

export type ProviderInfo = {
  key: string;
  label: string;
  base_url: string;
  docs: string;
  note: string | null;
};

export type CreateProviderInput = {
  workspace_id: string;
  owner_id: string;
  provider_key: string;
  encrypted_key: string;
  name?: string | null;
};

export type UpdateProviderInput = CreateProviderInput;

export type CardStatus = "active" | "paused";

export type Card = {
  card_id: string;
  workspace_id: string;
  owner_id: string;
  provider_id: string;
  name: string;
  model_id: string | null;
  status: CardStatus;
  key_hash: string;
  token_limit: number | null;
  token_limit_window: TokenLimitWindow | null;
  created_at: string;
  updated_at: string;
};

export type CreateCardResponse = {
  card: Card;
  api_key: string;
};

export type CreateCardInput = {
  workspace_id: string;
  owner_id: string;
  provider_id: string;
  name: string;
  key_hash: string;
  model_id?: string | null;
  status?: CardStatus;
  token_limit?: number | null;
  token_limit_window?: TokenLimitWindow | null;
};

export type UpdateCardInput = CreateCardInput;

export type TokenLimitWindow = "day" | "month";

export type UsageRange = "1h" | "today" | "7d" | "30d";

export type CostSource = "calculated" | "unpriced";

export type UsageStatus = "ok" | "error" | "aborted" | "limit_blocked";

export type SystemLogEntity = "user" | "workspace" | "card" | "provider" | "model" | "price";

export type UsageSummary = {
  workspace_id: string;
  card_id: string | null;
  provider_id: string | null;
  range: UsageRange;
  since: string;
  cost_usd: string;
  total_tokens: number;
  input_tokens: number;
  output_tokens: number;
  cached_input_tokens: number;
  reasoning_tokens: number;
  requests: number;
};

export type UsageLog = {
  usage_id: string;
  workspace_id: string;
  card_id: string;
  provider_id: string;
  model_id: string;
  status: UsageStatus;
  http_status: number | null;
  error_code: string | null;
  finish_reason: string | null;
  streamed: boolean;
  input_tokens: number;
  output_tokens: number;
  cached_input_tokens: number;
  reasoning_tokens: number;
  cache_write_tokens: number;
  total_tokens: number;
  cost_usd: number;
  cost_source: CostSource;
  latency_ms: number | null;
  created_at: string;
};

export type SystemLog = {
  log_id: string;
  workspace_id: string;
  actor_id: string | null;
  entity_type: SystemLogEntity;
  entity_id: string;
  action: string;
  created_at: string;
};
