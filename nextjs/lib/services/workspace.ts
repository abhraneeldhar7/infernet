import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { UpdateWorkspaceInput, Workspace, WorkspaceActiveResponse } from "@/lib/schema";

export const workspaceService = {
  list: (token: string): Promise<Workspace[]> =>
    apiRequest<Workspace[]>(ENDPOINTS.workspace.list(), token),

  active: (token: string, workspaceId?: string | null): Promise<WorkspaceActiveResponse> =>
    apiRequest<WorkspaceActiveResponse>(ENDPOINTS.workspace.active(workspaceId ?? undefined), token),

  get: (token: string, workspaceId: string): Promise<Workspace> =>
    apiRequest<Workspace>(ENDPOINTS.workspace.get(workspaceId), token),

  update: (token: string, workspaceId: string, input: UpdateWorkspaceInput): Promise<Workspace> =>
    apiRequest<Workspace>(ENDPOINTS.workspace.update(workspaceId), token, "PATCH", input),
};
