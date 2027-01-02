import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type { UsageLog } from "@/lib/entity";
import type { UserSummary } from "@/lib/services/user";

export const USAGE_PAGE_SIZE = 20;

export type UsageLogDetails = UsageLog & {
  card_name: string;
  provider_name: string;
  provider_key: string;
  provider_owner: UserSummary | null;
  model_name: string | null;
};

export type UsageLogPage = {
  items: UsageLog[];
  total: number;
  limit: number;
  offset: number;
};

export type CardUsage = {
  card_id: string;
  window: string | null;
  since: string | null;
  used: number;
  limit: number | null;
};

export type UsageFilters = {
  workspaceId: string;
  cardIds?: string[];
  providerIds?: string[];
  modelIds?: string[];
  statuses?: string[];
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
};

function params(filters: UsageFilters): Record<string, string | number | string[] | undefined> {
  return {
    workspace_id: filters.workspaceId,
    card_id: filters.cardIds?.length ? filters.cardIds : undefined,
    provider_id: filters.providerIds?.length ? filters.providerIds : undefined,
    model_id: filters.modelIds?.length ? filters.modelIds : undefined,
    status: filters.statuses?.length ? filters.statuses : undefined,
    from: filters.from,
    to: filters.to,
    limit: filters.limit,
    offset: filters.offset,
  };
}

export const usageService = {
  logs: async (filters: UsageFilters): Promise<UsageLogPage> => {
    const res = await apiRequest<UsageLogPage>(ENDPOINTS.usage.logs(params(filters)));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },
  cardUsage: async (cardId: string): Promise<CardUsage> => {
    const res = await apiRequest<CardUsage>(ENDPOINTS.usage.cardUsage(cardId));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },
};
