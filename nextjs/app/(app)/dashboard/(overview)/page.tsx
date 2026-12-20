import { cache } from "react";
import { notFound } from "next/navigation";

import DashboardView from "@/components/dashboard/dashboard-view";
import { cardService } from "@/lib/services/card";
import { providerService } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import { workspaceService } from "@/lib/services/workspace";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";

const getActiveWorkspace = cache(() => workspaceService.active());
const getAvailableCards = cache((workspaceId: string) => cardService.list(workspaceId));
const getAvailablePools = cache((workspaceId: string) => providerService.list(workspaceId));
const getCatalogue = cache(() => providerService.catalogue());
const getUsageLogs = cache((workspaceId: string, from: string, to: string) =>
  usageService.logs({ workspaceId, from, to }),
);

export default async function DashboardPage() {
  const { active: activeWorkspace } = await getActiveWorkspace();
  if (!activeWorkspace) {
    notFound();
  }

  const { from, to } = usageRangeDates(DEFAULT_USAGE_RANGE);
  const [availableCards, availablePools, catalogue, logs] = await Promise.all([
    getAvailableCards(activeWorkspace.workspace_id),
    getAvailablePools(activeWorkspace.workspace_id),
    getCatalogue(),
    getUsageLogs(activeWorkspace.workspace_id, from, to),
  ]);

  return (
    <DashboardView
      activeWorkspaceId={activeWorkspace.workspace_id}
      availableCards={availableCards}
      availablePools={availablePools}
      catalogue={catalogue}
      logs={logs}
    />
  );
}
