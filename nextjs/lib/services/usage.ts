import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";

export type UsageRange = "1h" | "today" | "7d" | "30d";

export type CostSource = "calculated" | "reported" | "unpriced";

export type UsageStatus = "ok" | "error" | "aborted" | "limit_blocked";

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
  audio_input_tokens: number;
  audio_output_tokens: number;
  image_input_tokens: number;
  image_output_tokens: number;
  image_count: number;
  audio_seconds: number;
  video_seconds: number;
  request_count: number;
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
  created_at: string;
};

export type SystemLogEntity = "user" | "workspace" | "card" | "provider" | "model" | "price";

export type SystemLog = {
  log_id: string;
  workspace_id: string;
  actor_id: string | null;
  entity_type: SystemLogEntity;
  entity_id: string;
  action: string;
  created_at: string;
};

export type UsageFilters = {
  workspaceId: string;
  cardId?: string;
  providerId?: string;
  range?: UsageRange;
};

function params(filters: UsageFilters): Record<string, string> {
  return {
    workspace_id: filters.workspaceId,
    ...(filters.cardId ? { card_id: filters.cardId } : {}),
    ...(filters.providerId ? { provider_id: filters.providerId } : {}),
    ...(filters.range ? { range: filters.range } : {}),
  };
}

export const usageService = {
  summary: (filters: UsageFilters): Promise<UsageSummary> =>
    apiRequest<UsageSummary>(ENDPOINTS.usage.summary(params(filters))),

  logs: (filters: UsageFilters & { limit?: number }): Promise<UsageLog[]> =>
    apiRequest<UsageLog[]>(
      ENDPOINTS.usage.logs({ ...params(filters), ...(filters.limit ? { limit: filters.limit } : {}) }),
    ),
};
