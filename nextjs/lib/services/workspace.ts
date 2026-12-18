import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type { User, Workspace } from "@/lib/schema";

export type UpdateWorkspaceInput = {
  name?: string;
};

export type WorkspaceActiveResponse = {
  active: Workspace | null;
  workspaces: Workspace[];
};

export const workspaceService = {
  list: async (): Promise<Workspace[]> => {
    const res = await apiRequest<Workspace[]>(ENDPOINTS.workspace.list());
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  active: async (newUser = false): Promise<WorkspaceActiveResponse> => {
    const res = await apiRequest<WorkspaceActiveResponse>(
      ENDPOINTS.workspace.active(newUser),
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  setActive: async (workspaceId: string): Promise<WorkspaceActiveResponse> => {
    const res = await apiRequest<WorkspaceActiveResponse>(
      ENDPOINTS.workspace.active(),
      "PUT",
      { workspace_id: workspaceId },
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  get: async (workspaceId: string): Promise<Workspace> => {
    const res = await apiRequest<Workspace>(ENDPOINTS.workspace.get(workspaceId));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  update: async (workspaceId: string, input: UpdateWorkspaceInput): Promise<Workspace> => {
    const res = await apiRequest<Workspace>(
      ENDPOINTS.workspace.update(workspaceId),
      "PATCH",
      input,
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  members: async (workspaceId: string): Promise<User[]> => {
    const res = await apiRequest<User[]>(ENDPOINTS.workspace.members(workspaceId));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },
};
