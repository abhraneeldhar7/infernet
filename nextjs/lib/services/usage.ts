import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { UsageLog } from "@/lib/schema";

export type UsageRangePreset = "1h" | "today" | "7d" | "month";

export type UsageRange = UsageRangePreset | "custom";

export type UsageRangeSelection =
  | { kind: "preset"; range: UsageRangePreset }
  | { kind: "custom"; from: Date; to: Date };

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
  logs: (filters: UsageFilters): Promise<UsageLog[]> =>
    apiRequest<UsageLog[]>(ENDPOINTS.usage.logs(params(filters))),
};
