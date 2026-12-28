import UsageView from "@/components/usage/usage-view";
import { bootstrapService } from "@/lib/services/bootstrap";
import { usageService } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";

export default async function ProviderUsagePage({
  params,
}: {
  params: Promise<{ providerId: string }>;
}) {
  const { providerId } = await params;
  const { active_workspace } = await bootstrapService.get();
  const workspaceId = active_workspace.workspace_id;
  const timeRange = usageRangeDates(DEFAULT_USAGE_RANGE);
  const result = await usageService.logs({
    workspaceId,
    providerIds: [providerId],
    ...timeRange,
    limit: 1000,
  });

  return <UsageView initialLogs={result.items} initialTotal={result.total} />;
}
