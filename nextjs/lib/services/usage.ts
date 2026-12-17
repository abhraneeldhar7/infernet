import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { UsageLog } from "@/lib/schema";

export type UsageRange = "1h" | "today" | "day" | "month" | "7d" | "30d" | "all" | "custom";

export type UsageSummary = {
  workspace_id: string;
  card_id: string | null;
  provider_id: string | null;
  range: UsageRange;
  since: string | null;
  cost_usd: string;
  total_tokens: number;
  input_tokens: number;
  output_tokens: number;
  cached_input_tokens: number;
  reasoning_tokens: number;
  requests: number;
};

export type UsagePoint = {
  bucket: string;
  total_tokens: number;
  cost_usd: string;
  requests: number;
};

export type UsageFilters = {
  workspaceId: string;
  cardId?: string;
  providerId?: string;
  range?: UsageRange | null;
  from?: string;
  to?: string;
};

function params(filters: UsageFilters): Record<string, string> {
  const range = filters.range === null ? "all" : filters.range;
  return {
    workspace_id: filters.workspaceId,
    ...(filters.cardId ? { card_id: filters.cardId } : {}),
    ...(filters.providerId ? { provider_id: filters.providerId } : {}),
    ...(range ? { range } : {}),
    ...(filters.from ? { from: filters.from } : {}),
    ...(filters.to ? { to: filters.to } : {}),
  };
}

export const usageService = {
  summary: (filters: UsageFilters): Promise<UsageSummary> =>
    apiRequest<UsageSummary>(ENDPOINTS.usage.summary(params(filters)), "GET", undefined, "default"),

  series: (filters: UsageFilters): Promise<UsagePoint[]> =>
    apiRequest<UsagePoint[]>(ENDPOINTS.usage.series(params(filters)), "GET", undefined, "default"),

  logs: (filters: UsageFilters & { limit?: number }): Promise<UsageLog[]> =>
    apiRequest<UsageLog[]>(
      ENDPOINTS.usage.logs({ ...params(filters), ...(filters.limit ? { limit: filters.limit } : {}) }),
    ),
};
