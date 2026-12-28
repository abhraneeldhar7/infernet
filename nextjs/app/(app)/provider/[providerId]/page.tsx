import ProviderOverview from "@/components/providers/provider-overview";
import { bootstrapService } from "@/lib/services/bootstrap";
import { cardService } from "@/lib/services/card";
import { providerService } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";

export default async function ProviderPage({
  params,
}: {
  params: Promise<{ providerId: string }>;
}) {
  const { providerId } = await params;
  const { active_workspace } = await bootstrapService.get();
  const workspaceId = active_workspace.workspace_id;
  const timeRange = usageRangeDates(DEFAULT_USAGE_RANGE);

  const [provider, cards, logs, catalogue, providers] = await Promise.all([
    providerService.get(providerId),
    cardService.list(workspaceId, providerId),
    usageService.logs({
      workspaceId,
      providerIds: [providerId],
      ...timeRange,
      limit: 1000,
    }),
    providerService.catalogue(),
    providerService.list(workspaceId),
  ]);

  return (
    <ProviderOverview
      provider={provider}
      workspaceId={workspaceId}
      cards={cards}
      initialLogs={logs.items}
      catalogue={catalogue}
      connectedUserProviders={providers}
    />
  );
}
