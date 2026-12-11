import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Provider, ProviderInfo } from "@/lib/types";

export const providerService = {
  catalog: (): Promise<ProviderInfo[]> =>
    apiRequest<ProviderInfo[]>(ENDPOINTS.provider.catalog()),

  list: (workspaceId: string): Promise<Provider[]> =>
    apiRequest<Provider[]>(ENDPOINTS.provider.list(workspaceId)),

  create: (workspaceId: string, input: Provider): Promise<Provider> =>
    apiRequest<Provider>(ENDPOINTS.provider.create(workspaceId), "POST", input),

  get: (workspaceId: string, providerId: string): Promise<Provider> =>
    apiRequest<Provider>(ENDPOINTS.provider.get(workspaceId, providerId)),

  update: (workspaceId: string, providerId: string, input: Provider): Promise<Provider> =>
    apiRequest<Provider>(ENDPOINTS.provider.update(workspaceId, providerId), "PATCH", input),

  remove: (workspaceId: string, providerId: string): Promise<void> =>
    apiRequest<void>(ENDPOINTS.provider.remove(workspaceId, providerId), "DELETE"),

  models: (workspaceId: string, providerId: string): Promise<string[]> =>
    apiRequest<string[]>(ENDPOINTS.provider.models(workspaceId, providerId)),
};
