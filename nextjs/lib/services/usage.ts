import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type { UsageLog } from "@/lib/schema";

export type UsageFilters = {
  workspaceId: string;
  cardId?: string;
  providerId?: string;
  modelId?: string;
  from?: string;
  to?: string;
};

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
  logs: async (filters: UsageFilters): Promise<UsageLog[]> => {
    const res = await apiRequest<UsageLog[]>(ENDPOINTS.usage.logs(params(filters)));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },
};
