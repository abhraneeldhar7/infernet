import "server-only";

import { apiRequest } from "@/lib/api/server";
import type { UsageFilters } from "@/lib/api/types";
import { ENDPOINTS } from "@/lib/endpoints";
import type { UsageLog } from "@/lib/schema";

export type {
  UsageFilters,
  UsageRange,
  UsageRangePreset,
  UsageRangeSelection,
} from "@/lib/api/types";

function params(filters: UsageFilters): Record<string, string> {
  return {
    workspace_id: filters.workspaceId,
    ...(filters.cardId ? { card_id: filters.cardId } : {}),
    ...(filters.providerId ? { provider_id: filters.providerId } : {}),
    ...(filters.modelId ? { model_id: filters.modelId } : {}),
    ...(filters.from ? { from: filters.from } : {}),
    ...(filters.to ? { to: filters.to } : {}),
  };
}

export const usageService = {
  logs: (filters: UsageFilters): Promise<UsageLog[]> =>
    apiRequest<UsageLog[]>(ENDPOINTS.usage.logs(params(filters))),
};
