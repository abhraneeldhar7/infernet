import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";

export const modelService = {
  forProvider: (providerId: string): Promise<string[]> =>
    apiRequest<string[]>(ENDPOINTS.provider.models(providerId)),
};
