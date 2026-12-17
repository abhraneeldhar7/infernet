import "server-only";

import { apiRequest } from "@/lib/api/server";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Model } from "@/lib/schema";

export const modelService = {
  get: (providerKey: string, modelId: string): Promise<Model> =>
    apiRequest<Model>(ENDPOINTS.model.get(providerKey, modelId)),
};
