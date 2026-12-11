import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Workspace } from "@/lib/types";

export const workspaceService = {
  list: (): Promise<Workspace[]> =>
    apiRequest<Workspace[]>(ENDPOINTS.workspace.listAvailable()),

  get: (workspaceId: string): Promise<Workspace> =>
    apiRequest<Workspace>(ENDPOINTS.workspace.get(workspaceId)),

  update: (workspaceId: string, input: Workspace): Promise<Workspace> =>
    apiRequest<Workspace>(ENDPOINTS.workspace.update(workspaceId), "PATCH", input),
};
