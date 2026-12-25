import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type { InboxItem } from "@/lib/entity";

export type InboxListResponse = {
  user: InboxItem[];
  workspace: InboxItem[];
};

export type InboxFilters = {
  workspaceId?: string;
  limit?: number;
  offset?: number;
};

export const inboxService = {
  list: async (filters: InboxFilters): Promise<InboxListResponse> => {
    const res = await apiRequest<InboxListResponse>(
      ENDPOINTS.inbox.list({
        workspace_id: filters.workspaceId,
        limit: filters.limit,
        offset: filters.offset,
      }),
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  markSeen: async (inboxId: string): Promise<InboxItem> => {
    const res = await apiRequest<InboxItem>(ENDPOINTS.inbox.markSeen(inboxId), "PATCH");
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },
};
