import "server-only";

import { apiRequest } from "@/lib/api/server";
import type {
  ConnectProviderInput,
  ProviderCatalogueEntry,
  ProviderInfo,
  UpdateProviderInput,
} from "@/lib/api/types";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Model, UserProvider } from "@/lib/schema";

export type {
  ConnectProviderInput,
  ProviderCatalogueEntry,
  ProviderInfo,
  UpdateProviderInput,
} from "@/lib/api/types";

export const providerService = {
  catalogue: (): Promise<ProviderInfo[]> =>
    apiRequest<ProviderInfo[]>(ENDPOINTS.provider.list()),

  list: (workspaceId: string): Promise<UserProvider[]> =>
    apiRequest<UserProvider[]>(ENDPOINTS.provider.list(workspaceId)),

  connect: (workspaceId: string, input: ConnectProviderInput): Promise<UserProvider> =>
    apiRequest<UserProvider>(ENDPOINTS.provider.connect(workspaceId), "POST", input),

  disconnect: (providerId: string): Promise<UserProvider> =>
    apiRequest<UserProvider>(ENDPOINTS.provider.disconnect(providerId), "POST"),

  get: (providerId: string): Promise<UserProvider> =>
    apiRequest<UserProvider>(ENDPOINTS.provider.get(providerId)),

  update: (providerId: string, input: UpdateProviderInput): Promise<UserProvider> =>
    apiRequest<UserProvider>(ENDPOINTS.provider.update(providerId), "PATCH", input),

  remove: (providerId: string): Promise<void> =>
    apiRequest<void>(ENDPOINTS.provider.remove(providerId), "DELETE"),

  models: (providerId: string): Promise<Model[]> =>
    apiRequest<Model[]>(ENDPOINTS.provider.models(providerId)),
};
