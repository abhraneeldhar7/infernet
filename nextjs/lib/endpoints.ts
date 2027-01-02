export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL!;

type ParamValue = string | number | boolean | null | undefined | Array<string | number>;
type Params = Record<string, ParamValue>;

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
    if (Array.isArray(value)) {
      for (const entry of value) {
        query.append(key, String(entry));
      }
    } else {
      query.set(key, String(value));
    }
  }

  const suffix = query.toString();
  return `${API_BASE_URL.replace(/\/$/, "")}${filled}${suffix ? `?${suffix}` : ""}`;
}

export const ENDPOINTS = {
  ping: () => build("/ping"),
  bootstrap: () => build("/api/users/bootstrap"),
  user: {
    me: () => build("/api/users/me"),
    update: () => build("/api/users/me"),
    completeOnboarding: () => build("/api/users/onboarding"),
    search: (query: string) => build("/api/users/search", { q: query }),
  },
  workspace: {
    active: () => build("/api/workspaces/active"),
    update: (workspaceId: string) => build("/api/workspaces/:workspaceId", { workspaceId }),
    members: (workspaceId: string) => build("/api/workspaces/:workspaceId/members", { workspaceId }),
    leave: (workspaceId: string) => build("/api/workspaces/:workspaceId/leave", { workspaceId }),
    purge: (workspaceId: string) => build("/api/workspaces/:workspaceId/purge", { workspaceId }),
    remove: (workspaceId: string) => build("/api/workspaces/:workspaceId", { workspaceId }),
  },
  model: {
    list: (providerKey: string) =>
      build("/api/providers/models", { provider_key: providerKey }),
    get: (modelId: string) => build("/api/models/:modelId", { modelId }),
  },
  provider: {
    list: (workspaceId: string) => build("/api/providers", { workspace_id: workspaceId }),
    catalogue: () => build("/api/providers/catalogue"),
    connect: (workspaceId: string) => build("/api/providers/connect", { workspace_id: workspaceId }),
    get: (providerId: string) => build("/api/providers/:providerId", { providerId }),
    update: (providerId: string) => build("/api/providers/:providerId", { providerId }),
    apiKey: (providerId: string) => build("/api/providers/:providerId/api-key", { providerId }),
    delete: (providerId: string) => build("/api/providers/:providerId", { providerId }),
  },
  card: {
    list: (workspaceId: string, providerId?: string) =>
      build("/api/cards", { workspace_id: workspaceId, provider_id: providerId }),
    create: (workspaceId: string) => build("/api/cards", { workspace_id: workspaceId }),
    get: (cardId: string) => build("/api/cards/:cardId", { cardId }),
    update: (cardId: string) => build("/api/cards/:cardId", { cardId }),
    resetKey: (cardId: string) => build("/api/cards/:cardId/reset-key", { cardId }),
    delete: (cardId: string) => build("/api/cards/:cardId", { cardId }),
  },
  usage: {
    logs: (filters: Params) => build("/api/usage/logs", filters),
    cardUsage: (cardId: string) => build("/api/usage/card/:cardId", { cardId }),
  },
  inbox: {
    list: (params: Params) => build("/api/inbox", params),
    markSeen: (inboxId: string) => build("/api/inbox/:inboxId/seen", { inboxId }),
  },
  webhook: {
    clerk: () => build("/webhooks/clerk"),
  },
} as const;
