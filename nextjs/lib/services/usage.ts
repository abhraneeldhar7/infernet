import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { UsageLog, UsageRange, UsageSummary } from "@/lib/schema";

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
  summary: (token: string, filters: UsageFilters): Promise<UsageSummary> =>
    apiRequest<UsageSummary>(ENDPOINTS.usage.summary(params(filters)), token),

  logs: (token: string, filters: UsageFilters & { limit?: number }): Promise<UsageLog[]> =>
    apiRequest<UsageLog[]>(
      ENDPOINTS.usage.logs({ ...params(filters), ...(filters.limit ? { limit: filters.limit } : {}) }),
      token,
    ),
};
