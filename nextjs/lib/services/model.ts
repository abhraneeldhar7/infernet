import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Model } from "@/lib/schema";

export const modelService = {
  get: async (providerKey: string, modelId: string): Promise<Model> => {
    const res = await apiRequest<Model>(ENDPOINTS.model.get(providerKey, modelId));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },
};
