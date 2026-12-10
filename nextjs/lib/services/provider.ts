import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Model, Provider, ProviderCatalogItem, ProviderCreateResult, Reply } from "@/lib/types";

export const providerService = {
  catalog: (workspaceId: string): Promise<ProviderCatalogItem[]> =>
    apiRequest<ProviderCatalogItem[]>(ENDPOINTS.provider.catalog(workspaceId)),

  list: (workspaceId: string): Promise<Provider[]> =>
    apiRequest<Provider[]>(ENDPOINTS.provider.list(workspaceId)),

  create: (
    workspaceId: string,
    input: { provider_key: string; api_key: string; name?: string },
  ): Promise<ProviderCreateResult> =>
    apiRequest<ProviderCreateResult>(ENDPOINTS.provider.create(workspaceId), "POST", input),

  get: (workspaceId: string, providerId: string): Promise<Provider> =>
    apiRequest<Provider>(ENDPOINTS.provider.get(workspaceId, providerId)),

  update: (
    workspaceId: string,
    providerId: string,
    input: { name?: string; api_key?: string },
  ): Promise<Provider> =>
    apiRequest<Provider>(ENDPOINTS.provider.update(workspaceId, providerId), "PATCH", input),

  remove: (workspaceId: string, providerId: string): Promise<Reply> =>
    apiRequest<Reply>(ENDPOINTS.provider.remove(workspaceId, providerId), "DELETE"),

  refresh: (workspaceId: string, providerId: string): Promise<Model[]> =>
    apiRequest<Model[]>(ENDPOINTS.provider.refresh(workspaceId, providerId), "POST"),

  models: (workspaceId: string, providerId: string): Promise<Model[]> =>
    apiRequest<Model[]>(ENDPOINTS.provider.models(workspaceId, providerId)),
};
