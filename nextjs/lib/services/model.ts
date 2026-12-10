import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Model } from "@/lib/types";

export const modelService = {
  list: (workspaceId: string): Promise<Model[]> =>
    apiRequest<Model[]>(ENDPOINTS.model.list(workspaceId)),
};
