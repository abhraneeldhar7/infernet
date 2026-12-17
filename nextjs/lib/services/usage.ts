import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { UsageLog } from "@/lib/schema";

export type UsageRange = "1h" | "today" | "day" | "month" | "7d" | "30d";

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
    apiRequest<UsageSummary>(ENDPOINTS.usage.summary(params(filters)), "GET", undefined, "default"),

  logs: (filters: UsageFilters & { limit?: number }): Promise<UsageLog[]> =>
    apiRequest<UsageLog[]>(
      ENDPOINTS.usage.logs({ ...params(filters), ...(filters.limit ? { limit: filters.limit } : {}) }),
    ),
};
