import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";

export type Provider = {
  provider_id: string;
  workspace_id: string;
  owner_id: string;
  provider_key: string;
  name: string | null;
  encrypted_key: string | null;
  created_at: string;
  updated_at: string;
};

export type ProviderCatalogueEntry = {
  key: string;
  label: string;
  base_url: string;
  home_url: string;
};

export type ProviderInfo = {
  provider_data: ProviderCatalogueEntry;
  models_count: {
    total: number;
    free: number;
  };
};

export type CreateProviderInput = {
  provider_key: string;
  encrypted_key: string;
  name?: string | null;
};

export type UpdateProviderInput = {
  name?: string | null;
  encrypted_key?: string;
};

export type ConnectProviderInput = {
  provider_key: string;
  encrypted_key: string;
  name?: string | null;
};

export const providerService = {
  catalogue: (): Promise<ProviderInfo[]> =>
    apiRequest<ProviderInfo[]>(ENDPOINTS.provider.list()),

  list: (workspaceId: string): Promise<Provider[]> =>
    apiRequest<Provider[]>(ENDPOINTS.provider.list(workspaceId)),

  create: (workspaceId: string, input: CreateProviderInput): Promise<Provider> =>
    apiRequest<Provider>(ENDPOINTS.provider.create(workspaceId), "POST", input),

  connect: (workspaceId: string, input: ConnectProviderInput): Promise<Provider> =>
    apiRequest<Provider>(ENDPOINTS.provider.connect(workspaceId), "POST", input),

  disconnect: (providerId: string): Promise<Provider> =>
    apiRequest<Provider>(ENDPOINTS.provider.disconnect(providerId), "POST"),

  get: (providerId: string): Promise<Provider> =>
    apiRequest<Provider>(ENDPOINTS.provider.get(providerId)),

  update: (providerId: string, input: UpdateProviderInput): Promise<Provider> =>
    apiRequest<Provider>(ENDPOINTS.provider.get(providerId), "PATCH", input),

  remove: (providerId: string): Promise<void> =>
    apiRequest<void>(ENDPOINTS.provider.get(providerId), "DELETE"),

  models: (providerId: string): Promise<string[]> =>
    apiRequest<string[]>(ENDPOINTS.provider.models(providerId)),
};
