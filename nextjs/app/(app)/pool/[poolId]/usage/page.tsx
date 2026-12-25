import UsageView from "@/components/dashboard/usage/usage-view";
import { bootstrapService } from "@/lib/services/bootstrap";
import { usageService, USAGE_PAGE_SIZE } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";

export default async function PoolUsagePage({
  params,
  searchParams,
}: {
  params: Promise<{ poolId: string }>;
  searchParams: Promise<{ openId?: string }>;
}) {
  const { poolId } = await params;
  const { openId } = await searchParams;
  const { active_workspace } = await bootstrapService.get();
  const workspaceId = active_workspace.workspace_id;
  const domain = usageRangeDates(DEFAULT_USAGE_RANGE);
  const result = await usageService.logs({
    workspaceId,
    providerIds: [poolId],
    ...domain,
    limit: 1000,
  });

  return (
    <UsageView
      workspaceId={workspaceId}
      providerId={poolId}
      initialChartLogs={result.items}
      initialLogs={result.items.slice(0, USAGE_PAGE_SIZE)}
      openId={openId ?? undefined}
    />
  );
}
