import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Workspace } from "@/lib/types";

export const workspaceService = {
  list: (token: string): Promise<Workspace[]> =>
    apiRequest<Workspace[]>(ENDPOINTS.workspace.list(), token),

  get: (token: string, workspaceId: string): Promise<Workspace> =>
    apiRequest<Workspace>(ENDPOINTS.workspace.get(workspaceId), token),
};
