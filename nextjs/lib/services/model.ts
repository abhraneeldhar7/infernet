import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";

export const modelService = {
  forProvider: (token: string, providerId: string): Promise<string[]> =>
    apiRequest<string[]>(ENDPOINTS.provider.models(providerId), token),
};
