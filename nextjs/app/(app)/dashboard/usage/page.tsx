import UsageView from "@/components/dashboard/usage/usage-view";
import { bootstrapService } from "@/lib/services/bootstrap";
import { usageService } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";

export default async function UsagePage({
  searchParams,
}: {
  searchParams: Promise<{ openId?: string }>;
}) {
  const { openId } = await searchParams;
  const { active_workspace } = await bootstrapService.get();
  const workspaceId = active_workspace.workspace_id;
  const timeRange = usageRangeDates(DEFAULT_USAGE_RANGE);
  const result = await usageService.logs({
    workspaceId,
    ...timeRange,
    limit: 1000,
  });

  return (
    <UsageView
      initialLogs={result.items}
      openId={openId ?? null}
    />
  );
}
