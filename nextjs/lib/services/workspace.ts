import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type {
  Workspace,
  WorkspaceMember,
  WorkspaceMemberDetails,
  WorkspaceMemberRole,
} from "@/lib/schema";

export type UpdateWorkspaceInput = {
  name?: string;
  image?: File;
};

export type WorkspacePurgeInput = {
  cards: boolean;
  usage: boolean;
  providers: boolean;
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
    const form = new FormData();
    if (input.name !== undefined) {
      form.set("name", input.name);
    }
    if (input.image) {
      form.set("image", input.image);
    }
    const res = await apiRequest<Workspace>(
      ENDPOINTS.workspace.update(workspaceId),
      "PATCH",
      form,
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  members: async (workspaceId: string): Promise<WorkspaceMemberDetails[]> => {
    const res = await apiRequest<WorkspaceMemberDetails[]>(
      ENDPOINTS.workspace.members(workspaceId),
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  updateMemberRole: async (
    workspaceId: string,
    userId: string,
    role: WorkspaceMemberRole,
  ): Promise<WorkspaceMember> => {
    const res = await apiRequest<WorkspaceMember>(
      ENDPOINTS.workspace.member(workspaceId, userId),
      "PATCH",
      { role },
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  removeMember: async (workspaceId: string, userId: string): Promise<void> => {
    const res = await apiRequest<void>(
      ENDPOINTS.workspace.member(workspaceId, userId),
      "DELETE",
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  leave: async (workspaceId: string): Promise<void> => {
    const res = await apiRequest<void>(
      ENDPOINTS.workspace.leave(workspaceId),
      "POST",
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  purge: async (workspaceId: string, input: WorkspacePurgeInput): Promise<void> => {
    const res = await apiRequest<void>(
      ENDPOINTS.workspace.purge(workspaceId),
      "POST",
      input,
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  remove: async (workspaceId: string): Promise<void> => {
    const res = await apiRequest<void>(
      ENDPOINTS.workspace.remove(workspaceId),
      "DELETE",
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },
};
