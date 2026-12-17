import "server-only";

import { cache } from "react";

import type { User, UserProvider, Workspace } from "@/lib/schema";
import { providerService, type ProviderInfo } from "@/lib/services/provider";
import { userService } from "@/lib/services/user";
import { workspaceService } from "@/lib/services/workspace";

export type OnboardingData = {
  user: User;
  catalogue: ProviderInfo[];
  workspace: Workspace | null;
  providers: UserProvider[];
};

export const getOnboardingData = cache(async (): Promise<OnboardingData> => {
  const [me, catalogue, active] = await Promise.all([
    userService.me(),
    providerService.catalogue(),
    workspaceService.active(),
  ]);

  const workspace = active.active;
  const providers = workspace
    ? await providerService.list(workspace.workspace_id)
    : [];

  return {
    user: me.user,
    catalogue,
    workspace,
    providers,
  };
});
