import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type { InboxItem, InboxScope } from "@/lib/schema";

export type InboxFilters = {
  scope: InboxScope;
  workspaceId?: string;
  limit?: number;
  offset?: number;
};

export const inboxService = {
  list: async (filters: InboxFilters): Promise<InboxItem[]> => {
    const res = await apiRequest<InboxItem[]>(
      ENDPOINTS.inbox.list({
        scope: filters.scope,
        workspace_id: filters.workspaceId,
        limit: filters.limit,
        offset: filters.offset,
      }),
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  recent: async (workspaceId: string, limit = 3): Promise<InboxItem[]> => {
    const [userItems, workspaceItems] = await Promise.all([
      inboxService.list({ scope: "user", limit, offset: 0 }),
      inboxService.list({ scope: "workspace", workspaceId, limit, offset: 0 }),
    ]);
    return [...userItems, ...workspaceItems]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, limit);
  },

  markSeen: async (inboxId: string): Promise<InboxItem> => {
    const res = await apiRequest<InboxItem>(ENDPOINTS.inbox.markSeen(inboxId), "PATCH");
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },
};
