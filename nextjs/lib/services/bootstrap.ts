import { cache } from "react";

import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type { User, Workspace } from "@/lib/entity";

export type Bootstrap = {
  user: User;
  available_workspaces: Workspace[];
  active_workspace: Workspace;
};

export const bootstrapService = {
  get: cache(async (): Promise<Bootstrap> => {
    const res = await apiRequest<Bootstrap>(ENDPOINTS.bootstrap());
    if (!res.ok) throw new Error(res.error);
    return res.data;
  }),
};
