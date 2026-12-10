/**
 * one place for every fastapi route.
 * params are user input, so they are encoded before they reach the url.
 */
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

type Params = Record<string, string | number>;

function build(path: string, params: Params = {}): string {
  const filled = path.replace(/:([a-zA-Z_]+)/g, (_, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`missing endpoint param "${key}" for ${path}`);
    }
    return encodeURIComponent(String(value));
  });
  return `${API_BASE_URL.replace(/\/$/, "")}${filled}`;
}

export const ENDPOINTS = {
  health: {
    liveness: () => build("/healthz"),
    ping: () => build("/ping"),
  },
  user: {
    me: () => build("/api/users/me"),
    deleteMe: () => build("/api/users/me"),
  },
  workspace: {
    list: () => build("/api/workspaces"),
    create: () => build("/api/workspaces"),
    get: (workspaceId: string) => build("/api/workspaces/:workspaceId", { workspaceId }),
    rename: (workspaceId: string) => build("/api/workspaces/:workspaceId", { workspaceId }),
    remove: (workspaceId: string) => build("/api/workspaces/:workspaceId", { workspaceId }),
  },
  provider: {
    catalog: (workspaceId: string) =>
      build("/api/workspaces/:workspaceId/providers/catalog", { workspaceId }),
    list: (workspaceId: string) => build("/api/workspaces/:workspaceId/providers", { workspaceId }),
    create: (workspaceId: string) => build("/api/workspaces/:workspaceId/providers", { workspaceId }),
    get: (workspaceId: string, providerId: string) =>
      build("/api/workspaces/:workspaceId/providers/:providerId", { workspaceId, providerId }),
    update: (workspaceId: string, providerId: string) =>
      build("/api/workspaces/:workspaceId/providers/:providerId", { workspaceId, providerId }),
    remove: (workspaceId: string, providerId: string) =>
      build("/api/workspaces/:workspaceId/providers/:providerId", { workspaceId, providerId }),
    refresh: (workspaceId: string, providerId: string) =>
      build("/api/workspaces/:workspaceId/providers/:providerId/refresh", { workspaceId, providerId }),
    models: (workspaceId: string, providerId: string) =>
      build("/api/workspaces/:workspaceId/providers/:providerId/models", { workspaceId, providerId }),
  },
  model: {
    list: (workspaceId: string) => build("/api/workspaces/:workspaceId/models", { workspaceId }),
  },
  card: {
    list: (workspaceId: string) => build("/api/workspaces/:workspaceId/cards", { workspaceId }),
    create: (workspaceId: string) => build("/api/workspaces/:workspaceId/cards", { workspaceId }),
    get: (workspaceId: string, cardId: string) =>
      build("/api/workspaces/:workspaceId/cards/:cardId", { workspaceId, cardId }),
    update: (workspaceId: string, cardId: string) =>
      build("/api/workspaces/:workspaceId/cards/:cardId", { workspaceId, cardId }),
    remove: (workspaceId: string, cardId: string) =>
      build("/api/workspaces/:workspaceId/cards/:cardId", { workspaceId, cardId }),
  },
  usage: {
    summary: (workspaceId: string, cardId: string, range: string) =>
      build("/api/workspaces/:workspaceId/cards/:cardId/usage?range=:range", {
        workspaceId,
        cardId,
        range,
      }),
    logs: (workspaceId: string, cardId: string, range: string, limit: number) =>
      build("/api/workspaces/:workspaceId/cards/:cardId/usage/logs?range=:range&limit=:limit", {
        workspaceId,
        cardId,
        range,
        limit,
      }),
    history: (workspaceId: string, cardId: string) =>
      build("/api/workspaces/:workspaceId/cards/:cardId/history", { workspaceId, cardId }),
  },
  gateway: {
    models: () => build("/v1/models"),
    chatCompletions: () => build("/v1/chat/completions"),
  },
  webhook: {
    clerk: () => build("/webhooks/clerk"),
  },
} as const;

export { API_BASE_URL };
