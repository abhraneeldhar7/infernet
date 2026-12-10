import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { UsageRange, UsageSummary } from "@/lib/types";

export const usageService = {
  summary: (workspaceId: string, cardId: string, range: UsageRange): Promise<UsageSummary> =>
    apiRequest<UsageSummary>(ENDPOINTS.usage.summary(workspaceId, cardId, range)),

  logs: (
    workspaceId: string,
    cardId: string,
    range: UsageRange,
    limit = 50,
  ): Promise<Record<string, unknown>[]> =>
    apiRequest<Record<string, unknown>[]>(
      ENDPOINTS.usage.logs(workspaceId, cardId, range, limit),
    ),

  history: (workspaceId: string, cardId: string): Promise<Record<string, unknown>[]> =>
    apiRequest<Record<string, unknown>[]>(ENDPOINTS.usage.history(workspaceId, cardId)),
};
