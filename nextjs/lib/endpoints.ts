export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL!;

type Params = Record<string, string | number | boolean | null | undefined>;

function build(path: string, params: Params = {}): string {
  const filled = path.replace(/:([a-zA-Z_]+)/g, (_, key: string) => {
    const value = params[key];
    if (value === undefined || value === null) {
      throw new Error(`missing endpoint param "${key}" for ${path}`);
    }
    return encodeURIComponent(String(value));
  });

  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || path.includes(`:${key}`)) {
      continue;
    }
    query.set(key, String(value));
  }

  const suffix = query.toString();
  return `${API_BASE_URL.replace(/\/$/, "")}${filled}${suffix ? `?${suffix}` : ""}`;
}

export const ENDPOINTS = {
  ping: () => build("/ping"),
  user: {
    me: () => build("/api/users/me"),
    get: (userId: string) => build("/api/users/:userId", { userId }),
    update: () => build("/api/users/me"),
    completeOnboarding: () => build("/api/users/me/onboarding"),
  },
  workspace: {
    list: () => build("/api/workspaces/list-available"),
    active: (newUser?: boolean) => build("/api/workspaces/active", { new_user: newUser }),
    get: (workspaceId: string) => build("/api/workspaces/:workspaceId", { workspaceId }),
    update: (workspaceId: string) => build("/api/workspaces/:workspaceId", { workspaceId }),
    members: (workspaceId: string) => build("/api/workspaces/:workspaceId/members", { workspaceId }),
    member: (workspaceId: string, userId: string) =>
      build("/api/workspaces/:workspaceId/members/:userId", { workspaceId, userId }),
    leave: (workspaceId: string) => build("/api/workspaces/:workspaceId/leave", { workspaceId }),
    purge: (workspaceId: string) => build("/api/workspaces/:workspaceId/purge", { workspaceId }),
    remove: (workspaceId: string) => build("/api/workspaces/:workspaceId", { workspaceId }),
  },
  model: {
    get: (providerKey: string, modelId: string) =>
      build("/api/models", { provider_key: providerKey, model_id: modelId }),
  },
  provider: {
    list: (workspaceId?: string) => build("/api/providers/", { workspace_id: workspaceId }),
    connect: (workspaceId: string) => build("/api/providers/connect", { workspace_id: workspaceId }),
    get: (providerId: string) => build("/api/providers/:providerId", { providerId }),
    update: (providerId: string) => build("/api/providers/:providerId", { providerId }),
    delete: (providerId: string) => build("/api/providers/:providerId", { providerId }),
    disconnect: (providerId: string) => build("/api/providers/:providerId/disconnect", { providerId }),
    models: (providerId: string) => build("/api/providers/:providerId/models", { providerId }),
  },
  card: {
    list: (workspaceId: string, providerId?: string) =>
      build("/api/cards", { workspace_id: workspaceId, provider_id: providerId }),
    create: (workspaceId: string) => build("/api/cards", { workspace_id: workspaceId }),
    get: (cardId: string) => build("/api/cards/:cardId", { cardId }),
    update: (cardId: string) => build("/api/cards/:cardId", { cardId }),
    remove: (cardId: string) => build("/api/cards/:cardId", { cardId }),
  },
  usage: {
    logs: (filters: Params) => build("/api/usage/logs", filters),
  },
  dashboard: {
    recent: (workspaceId: string) => build("/api/dashboard/recent", { workspace_id: workspaceId }),
  },
  inbox: {
    list: (params: Params) => build("/api/inbox", params),
    markSeen: (inboxId: string) => build("/api/inbox/:inboxId/seen", { inboxId }),
  },
  webhook: {
    clerk: () => build("/webhooks/clerk"),
  },
} as const;
