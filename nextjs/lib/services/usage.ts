import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { SystemLog, UsageLog, UsageRange, UsageSummary } from "@/lib/types";

export const usageService = {
  summary: (workspaceId: string, cardId: string, range: UsageRange): Promise<UsageSummary> =>
    apiRequest<UsageSummary>(ENDPOINTS.card.usage(workspaceId, cardId, range)),

  logs: (workspaceId: string, cardId: string, range: UsageRange, limit = 50): Promise<UsageLog[]> =>
    apiRequest<UsageLog[]>(ENDPOINTS.card.logs(workspaceId, cardId, range, limit)),

  history: (workspaceId: string, cardId: string): Promise<SystemLog[]> =>
    apiRequest<SystemLog[]>(ENDPOINTS.card.history(workspaceId, cardId)),
};
