import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Model, UserProvider } from "@/lib/schema";

export type ProviderCatalogueEntry = {
  key: string;
  label: string;
  base_url: string;
  home_url: string;
  default_model: string | null;
  models_url: string | null;
};

export type ProviderInfo = {
  provider_data: ProviderCatalogueEntry;
  models_count: {
    total: number;
    free: number;
  };
};

export type UpdateProviderInput = {
  name?: string;
  api_key?: string;
};

export type ConnectProviderInput = {
  provider_key: string;
  api_key: string;
  name: string;
};

export const providerService = {
  catalogue: async (): Promise<ProviderInfo[]> => {
    const res = await apiRequest<ProviderInfo[]>(ENDPOINTS.provider.list());
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  list: async (workspaceId: string): Promise<UserProvider[]> => {
    const res = await apiRequest<UserProvider[]>(ENDPOINTS.provider.list(workspaceId));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  connect: async (workspaceId: string, input: ConnectProviderInput): Promise<UserProvider> => {
    const res = await apiRequest<UserProvider>(
      ENDPOINTS.provider.connect(workspaceId),
      "POST",
      input,
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  get: async (providerId: string): Promise<UserProvider> => {
    const res = await apiRequest<UserProvider>(ENDPOINTS.provider.get(providerId));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  update: async (providerId: string, input: UpdateProviderInput): Promise<UserProvider> => {
    const res = await apiRequest<UserProvider>(
      ENDPOINTS.provider.update(providerId),
      "PATCH",
      input,
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  delete: async (providerId: string): Promise<void> => {
    const res = await apiRequest<void>(ENDPOINTS.provider.delete(providerId), "DELETE");
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  disconnect: async (providerId: string): Promise<void> => {
    const res = await apiRequest<void>(ENDPOINTS.provider.disconnect(providerId), "PATCH");
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  models: async (providerId: string): Promise<Model[]> => {
    const res = await apiRequest<Model[]>(ENDPOINTS.provider.models(providerId));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },
};
