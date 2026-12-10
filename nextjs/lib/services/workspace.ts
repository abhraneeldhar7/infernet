import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Reply, Workspace } from "@/lib/types";

export const workspaceService = {
  list: (): Promise<Workspace[]> => apiRequest<Workspace[]>(ENDPOINTS.workspace.list()),

  create: (name: string): Promise<Workspace> =>
    apiRequest<Workspace>(ENDPOINTS.workspace.create(), "POST", { name, owner_id: "" }),

  get: (workspaceId: string): Promise<Workspace> =>
    apiRequest<Workspace>(ENDPOINTS.workspace.get(workspaceId)),

  rename: (workspaceId: string, name: string): Promise<Workspace> =>
    apiRequest<Workspace>(ENDPOINTS.workspace.rename(workspaceId), "PATCH", { name }),

  remove: (workspaceId: string): Promise<Reply> =>
    apiRequest<Reply>(ENDPOINTS.workspace.remove(workspaceId), "DELETE"),
};
