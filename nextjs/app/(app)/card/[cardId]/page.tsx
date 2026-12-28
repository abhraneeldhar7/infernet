import CardOverview from "@/components/cards/card-overview";
import { bootstrapService } from "@/lib/services/bootstrap";
import { cardService } from "@/lib/services/card";
import { providerService } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";

export default async function CardPage({
  params,
}: {
  params: Promise<{ cardId: string }>;
}) {
  const { cardId } = await params;
  const { active_workspace } = await bootstrapService.get();
  const workspaceId = active_workspace.workspace_id;
  const timeRange = usageRangeDates(DEFAULT_USAGE_RANGE);
  const [card, providers, catalogue, logs] = await Promise.all([
    cardService.get(cardId),
    providerService.list(workspaceId),
    providerService.catalogue(),
    usageService.logs({
      workspaceId,
      cardIds: [cardId],
      ...timeRange,
      limit: 1000,
    }),
  ]);
  const modelEntries = await Promise.all(
    providers.map(async (provider) => [
      provider.provider_id,
      await providerService.models(provider.provider_id).catch(() => []),
    ] as const),
  );
  const modelsByProvider = Object.fromEntries(modelEntries);

  return (
    <CardOverview
      card={card}
      connectedUserProviders={providers}
      catalogue={catalogue}
      modelsByProvider={modelsByProvider}
      initialLogs={logs.items}
      initialTotal={logs.total}
    />
  );
}
