export type User = {
  user_id: string;
  clerk_user_id: string;
  email: string;
  name: string | null;
  created_at: string;
};

export type WorkspaceMemberRole = "owner" | "admin" | "member";

export type Workspace = {
  workspace_id: string;
  name: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
};

export type Provider = {
  provider_id: string;
  workspace_id: string;
  provider_key: string;
  name: string | null;
  encrypted_key: string;
  created_at: string;
  updated_at: string;
};

export type Model = {
  model_id: string;
  provider_key: string;
  display_name: string | null;
  context_window: number | null;
  max_output_tokens: number | null;
  output_modalities: string;
  supports_streaming: boolean;
  supports_tools: boolean;
  is_deprecated: boolean;
  indexed_at: string;
  created_at: string;
};

export type ProviderInfo = {
  key: string;
  label: string;
  base_url: string;
  docs: string;
  note: string | null;
};

export type CardStatus = "active" | "paused";

export type Card = {
  card_id: string;
  workspace_id: string;
  owner_id: string;
  provider_id: string;
  name: string;
  model_id: string | null;
  status: CardStatus;
  token_quota_daily: number | null;
  token_quota_monthly: number | null;
  max_output_tokens: number | null;
  soft_threshold_pct: number;
  reserved_tokens: number;
  reserved_at: string | null;
  created_at: string;
  updated_at: string;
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

export type UsageLog = {
  usage_id: string;
  request_id: string;
  workspace_id: string;
  card_id: string;
  provider_id: string;
  model_id: string;
  status: string;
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
  price_snapshot: string | null;
  cost_usd: number;
  cost_source: string;
  latency_ms: number | null;
  ttft_ms: number | null;
  created_at: string;
};

export type SystemLog = {
  log_id: string;
  workspace_id: string;
  actor_id: string | null;
  entity_type: string;
  entity_id: string;
  action: string;
  changes: string | null;
  created_at: string;
};
