import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type {
  CreateProviderInput,
  Provider,
  ProviderInfo,
  UpdateProviderInput,
} from "@/lib/schema";

export const providerService = {
  catalogue: (token: string): Promise<ProviderInfo[]> =>
    apiRequest<ProviderInfo[]>(ENDPOINTS.provider.list(), token),

  list: (token: string, workspaceId: string): Promise<Provider[]> =>
    apiRequest<Provider[]>(ENDPOINTS.provider.list(workspaceId), token),

  create: (token: string, workspaceId: string, input: CreateProviderInput): Promise<Provider> =>
    apiRequest<Provider>(ENDPOINTS.provider.create(workspaceId), token, "POST", input),

  get: (token: string, providerId: string): Promise<Provider> =>
    apiRequest<Provider>(ENDPOINTS.provider.get(providerId), token),

  update: (token: string, providerId: string, input: UpdateProviderInput): Promise<Provider> =>
    apiRequest<Provider>(ENDPOINTS.provider.get(providerId), token, "PATCH", input),

  remove: (token: string, providerId: string): Promise<void> =>
    apiRequest<void>(ENDPOINTS.provider.get(providerId), token, "DELETE"),

  models: (token: string, providerId: string): Promise<string[]> =>
    apiRequest<string[]>(ENDPOINTS.provider.models(providerId), token),
};
