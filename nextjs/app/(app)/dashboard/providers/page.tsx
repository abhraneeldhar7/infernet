import { cache } from "react";
import { notFound } from "next/navigation";

import ProvidersView from "@/components/dashboard/providers/providers-view";
import type { User } from "@/lib/schema";
import { providerService } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import { userService } from "@/lib/services/user";
import { workspaceService } from "@/lib/services/workspace";
import { usageRangeDates } from "@/lib/usage/range";

const getActiveWorkspace = cache(() => workspaceService.active());
const getConnectedUserProviders = cache((workspaceId: string) => providerService.list(workspaceId));
const getCatalogue = cache(() => providerService.catalogue());
const getUsageLogs = cache((workspaceId: string, from: string, to: string) =>
  usageService.logs({ workspaceId, from, to }),
);
const getOwner = cache((userId: string) => userService.getById(userId).catch(() => null));

export default async function PoolsPage() {
  const { active: activeWorkspace } = await getActiveWorkspace();
  if (!activeWorkspace) {
    notFound();
  }

  const { from, to } = usageRangeDates({ kind: "preset", range: "7d" });
  const [connectedUserProviders, catalogue, logs] = await Promise.all([
    getConnectedUserProviders(activeWorkspace.workspace_id),
    getCatalogue(),
    getUsageLogs(activeWorkspace.workspace_id, from, to),
  ]);
  const ownerIds = [...new Set(connectedUserProviders.map((provider) => provider.owner_id))];
  const ownerEntries = await Promise.all(
    ownerIds.map(async (ownerId) => [ownerId, await getOwner(ownerId)] as const),
  );
  const owners = Object.fromEntries(ownerEntries) as Record<string, User | null>;

  return (
    <ProvidersView
      activeWorkspaceId={activeWorkspace.workspace_id}
      connectedUserProviders={connectedUserProviders}
      catalogue={catalogue}
      logs={logs}
      usageFrom={from}
      usageTo={to}
      owners={owners}
    />
  );
}
