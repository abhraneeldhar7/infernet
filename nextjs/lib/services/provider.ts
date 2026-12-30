import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Model, ProviderStatus, UserProvider } from "@/lib/entity";

export type UserProviderDetails = UserProvider & {
  encrypted_key: null;
};

export type ProviderCatalogueEntry = {
  key: string;
  label: string;
  base_url: string;
  home_url: string;
  default_model: string | null;
  models_url: string;
  api_key_env: string | null;
  auth: string;
  models_params: [string, string][];
};

export type ProviderInfo = {
  provider_data: ProviderCatalogueEntry;
  models_count: {
    total: number;
    free: number;
  };
};

export type ConnectProviderInput = {
  provider_key: string;
  api_key: string;
  name: string;
};

export type UpdateProviderInput = {
  name?: string;
  status?: ProviderStatus;
};

let catalogueCache: ProviderInfo[] | null = null;
let cataloguePromise: Promise<ProviderInfo[]> | null = null;

export const providerService = {
  catalogue: async (): Promise<ProviderInfo[]> => {
    if (catalogueCache) return catalogueCache;
    if (!cataloguePromise) {
      cataloguePromise = apiRequest<ProviderInfo[]>(ENDPOINTS.provider.catalogue())
        .then((res) => {
          if (!res.ok) throw new Error(res.error);
          catalogueCache = res.data;
          return res.data;
        })
        .catch((err) => {
          cataloguePromise = null;
          throw err;
        });
    }
    return cataloguePromise;
  },

  list: async (workspaceId: string): Promise<UserProviderDetails[]> => {
    const res = await apiRequest<UserProviderDetails[]>(ENDPOINTS.provider.list(workspaceId));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  connect: async (workspaceId: string, input: ConnectProviderInput): Promise<UserProviderDetails> => {
    const res = await apiRequest<UserProviderDetails>(
      ENDPOINTS.provider.connect(workspaceId),
      "POST",
      input,
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  get: async (providerId: string): Promise<UserProviderDetails> => {
    const res = await apiRequest<UserProviderDetails>(ENDPOINTS.provider.get(providerId));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  update: async (
    providerId: string,
    input: UpdateProviderInput,
  ): Promise<UserProviderDetails> => {
    const res = await apiRequest<UserProviderDetails>(
      ENDPOINTS.provider.update(providerId),
      "PATCH",
      input,
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  changeApiKey: async (providerId: string, apiKey: string): Promise<UserProviderDetails> => {
    const res = await apiRequest<UserProviderDetails>(
      ENDPOINTS.provider.apiKey(providerId),
      "PATCH",
      { api_key: apiKey },
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  delete: async (providerId: string): Promise<void> => {
    const res = await apiRequest<void>(ENDPOINTS.provider.delete(providerId), "DELETE");
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  models: async (providerId: string): Promise<Model[]> => {
    const res = await apiRequest<Model[]>(ENDPOINTS.model.list({ provider_id: providerId }));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  model: async (providerKey: string, modelId: string): Promise<Model> => {
    const res = await apiRequest<Model>(ENDPOINTS.model.get(providerKey, modelId));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  getModel: async (modelId: string): Promise<Model> => {
    const res = await apiRequest<Model>(ENDPOINTS.model.get(undefined, modelId));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },
};
