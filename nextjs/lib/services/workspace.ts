import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { UpdateWorkspaceInput, Workspace } from "@/lib/schema";

export const workspaceService = {
  list: (token: string): Promise<Workspace[]> =>
    apiRequest<Workspace[]>(ENDPOINTS.workspace.list(), token),

  get: (token: string, workspaceId: string): Promise<Workspace> =>
    apiRequest<Workspace>(ENDPOINTS.workspace.get(workspaceId), token),

  update: (token: string, workspaceId: string, input: UpdateWorkspaceInput): Promise<Workspace> =>
    apiRequest<Workspace>(ENDPOINTS.workspace.update(workspaceId), token, "PATCH", input),
};
