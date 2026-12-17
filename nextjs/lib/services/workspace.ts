import "server-only";

import { apiRequest } from "@/lib/api/server";
import type {
  UpdateWorkspaceInput,
  WorkspaceActiveResponse,
} from "@/lib/api/types";
import { ENDPOINTS } from "@/lib/endpoints";
import type { User, Workspace } from "@/lib/schema";

export type { UpdateWorkspaceInput, WorkspaceActiveResponse } from "@/lib/api/types";

export const workspaceService = {
  list: (): Promise<Workspace[]> =>
    apiRequest<Workspace[]>(ENDPOINTS.workspace.list()),

  active: (workspaceId?: string | null): Promise<WorkspaceActiveResponse> =>
    apiRequest<WorkspaceActiveResponse>(ENDPOINTS.workspace.active(workspaceId ?? undefined)),

  get: (workspaceId: string): Promise<Workspace> =>
    apiRequest<Workspace>(ENDPOINTS.workspace.get(workspaceId)),

  update: (workspaceId: string, input: UpdateWorkspaceInput): Promise<Workspace> =>
    apiRequest<Workspace>(ENDPOINTS.workspace.update(workspaceId), "PATCH", input),

  members: (workspaceId: string): Promise<User[]> =>
    apiRequest<User[]>(ENDPOINTS.workspace.members(workspaceId)),
};
