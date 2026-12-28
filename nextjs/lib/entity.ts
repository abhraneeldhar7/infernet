// FastAPI entity models mirrored for frontend (FastAPI is source of truth)
// Source: fastapi/app/core/entity.py

export type WorkspaceMemberRole = "owner" | "admin" | "member";

export type WorkspaceType = "personal" | "shared";

export interface User {
  user_id: string;
  email: string;
  name: string;
  avatar_url: string | null;
  created_at: string; // ISO datetime
}

export interface Workspace {
  workspace_id: string; // UUID
  name: string;
  type: WorkspaceType;
  logo_url: string | null;
  created_at: string; // ISO datetime
  updated_at: string; // ISO datetime
}

export interface WorkspaceMember {
  workspace_id: string; // UUID
  user_id: string;
  role: WorkspaceMemberRole;
  created_at: string; // ISO datetime
  updated_at: string; // ISO datetime
}

export interface ClerkMembership {
  workspaceId: string;
  role: WorkspaceMemberRole;
}

export interface ClerkSessionClaim {
  membership: ClerkMembership[];
  isOnboardingComplete: boolean;
}

export type ProviderStatus = "enabled" | "disabled";

export interface UserProvider {
  provider_id: string; // UUID
  workspace_id: string; // UUID
  owner_id: string;
  provider_key: string;
  name: string;
  encrypted_key: string | null;
  status: ProviderStatus;
  created_at: string; // ISO datetime
  updated_at: string; // ISO datetime
}

export interface Model {
  model_id: string; // UUID
  provider_key: string;
  model_key: string;
  display_name: string;
  model_type: string;
  context_window: number | null;
  max_output_tokens: number | null;
  output_modalities: string[];
  input_modalities: string[];
  supports_streaming: boolean;
  supports_tools: boolean;
  is_deprecated: boolean;
  input_per_1m: number;
  output_per_1m: number;
  cached_input_per_1m: number;
  cache_write_per_1m: number;
  reasoning_per_1m: number;
  audio_input_token_per_1m: number;
  audio_output_token_per_1m: number;
  image_input_token_per_1m: number;
  image_output_token_per_1m: number;
  image_per_unit: number;
  audio_per_second: number;
  video_per_second: number;
  per_request: number;
  last_synced_price_at: string | null; // ISO datetime
  indexed_at: string; // ISO datetime
  created_at: string; // ISO datetime
}

export type CardStatus = "active" | "paused";

export type TokenLimitWindow = "day" | "month";

export type InferenceMode = "auto" | "free" | "fixed";

export interface Card {
  card_id: string; // UUID
  workspace_id: string; // UUID
  owner_id: string;
  name: string;
  mode: InferenceMode;
  allowed_provider_ids: string[]; // UUIDs
  fixed_model_id: string | null; // UUID
  status: CardStatus;
  key_hash: string;
  token_limit: number | null;
  token_limit_window: TokenLimitWindow | null;
  created_at: string; // ISO datetime
  updated_at: string; // ISO datetime
}

export type UsageStatus = "ok" | "error" | "aborted" | "limit_blocked";

export type CostSource = "calculated" | "reported" | "unpriced";

export interface UsageLog {
  usage_id: string; // UUID
  workspace_id: string; // UUID
  card_id: string; // UUID
  provider_id: string; // UUID
  model_id: string; // UUID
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
  audio_input_tokens: number;
  audio_output_tokens: number;
  image_input_tokens: number;
  image_output_tokens: number;
  image_count: number;
  audio_seconds: number;
  video_seconds: number;
  request_count: number;
  total_tokens: number;
  cost_usd: number;
  cost_source: CostSource;
  latency_ms: number | null;
  created_at: string; // ISO datetime
}

export type InboxScope = "user" | "workspace";

export type InboxKind = "notification" | "alert";

export interface InboxItem {
  inbox_id: string; // UUID
  scope: InboxScope;
  kind: InboxKind;
  title: string;
  content: string;
  user_id: string | null;
  workspace_id: string | null; // UUID
  seen: boolean;
  created_at: string; // ISO datetime
}

export type SystemLogEntity = "user" | "workspace" | "card" | "provider" | "model" | "price";

export interface SystemLog {
  log_id: string; // UUID
  workspace_id: string; // UUID
  actor_id: string | null;
  entity_type: SystemLogEntity;
  entity_id: string; // UUID
  action: string;
  created_at: string; // ISO datetime
}
