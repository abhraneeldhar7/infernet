import { cache } from "react";
import { notFound } from "next/navigation";

import DashboardView from "@/components/dashboard/dashboard-view";
import { cardService, type CardWithNames, type CardWithUsage } from "@/lib/services/card";
import { dashboardService } from "@/lib/services/dashboard";
import { modelService } from "@/lib/services/model";
import { providerService } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import { userService } from "@/lib/services/user";
import { workspaceService } from "@/lib/services/workspace";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";

const getActiveWorkspace = cache(() => workspaceService.active());
const getAvailableCards = cache((workspaceId: string) => cardService.list(workspaceId));
const getAvailablePools = cache((workspaceId: string) => providerService.list(workspaceId));
const getCatalogue = cache(() => providerService.catalogue());
const getUsageLogs = cache((workspaceId: string, from: string, to: string) =>
  usageService.logs({ workspaceId, from, to }),
);
const getRecentDashboard = cache((workspaceId: string) => dashboardService.recent(workspaceId));
const getCurrentUser = cache(() => userService.me());
const getCardOwner = cache((userId: string) =>
  userService.getById(userId).catch(() => null),
);
const getCardProvider = cache((providerId: string) =>
  providerService.get(providerId).catch(() => null),
);
const getCardModel = cache((providerKey: string, modelId: string) =>
  modelService.get(providerKey, modelId).catch(() => null),
);

async function resolveCard(card: CardWithUsage): Promise<CardWithNames> {
  const [owner, inference] = await Promise.all([
    getCardOwner(card.owner_id),
    Promise.all(
      card.inference.map(async (entry) => {
        const provider = await getCardProvider(entry.provider_id);
        const model =
          provider && entry.model_id
            ? await getCardModel(provider.provider_key, entry.model_id)
            : null;
        return {
          ...entry,
          provider_name: provider?.name ?? "",
          model_name: model?.display_name ?? null,
        };
      }),
    ),
  ]);

  return {
    ...card,
    owner_name: owner?.name ?? "",
    inference,
  };
}

export default async function DashboardPage() {
  const { active: activeWorkspace } = await getActiveWorkspace();
  if (!activeWorkspace) {
    notFound();
  }

  const { from, to } = usageRangeDates(DEFAULT_USAGE_RANGE);
  const [cardList, availablePools, catalogue, logs, recent, me] = await Promise.all([
    getAvailableCards(activeWorkspace.workspace_id),
    getAvailablePools(activeWorkspace.workspace_id),
    getCatalogue(),
    getUsageLogs(activeWorkspace.workspace_id, from, to),
    getRecentDashboard(activeWorkspace.workspace_id),
    getCurrentUser(),
  ]);
  const availableCards = await Promise.all(cardList.map(resolveCard));

  return (
    <DashboardView
      activeWorkspaceId={activeWorkspace.workspace_id}
      workspaceLogoUrl={activeWorkspace.logo_url}
      availableCards={availableCards}
      availablePools={availablePools}
      catalogue={catalogue}
      logs={logs}
      recentRequests={recent.requests}
      recentInbox={recent.inbox}
      user={me.user}
    />
  );
}
