import "server-only";

import { cache } from "react";

import type { ProviderInfo } from "@/lib/api/types";
import type { UserProvider } from "@/lib/schema";
import { providerService } from "@/lib/services/provider";
import { getShellData } from "@/features/workspaces/queries";

export const getWorkspaceProviders = cache(async (): Promise<UserProvider[]> => {
  const { activeWorkspace } = await getShellData();
  if (!activeWorkspace) {
    return [];
  }
  return providerService.list(activeWorkspace.workspace_id);
});

export const getProviderCatalogue = cache((): Promise<ProviderInfo[]> => {
  return providerService.catalogue();
});
