import DashboardView from "@/components/dashboard/dashboard-view";
import { bootstrapService } from "@/lib/services/bootstrap";
import { cardService } from "@/lib/services/card";
import { inboxService } from "@/lib/services/inbox";
import { usageService } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";

export default async function DashboardPage() {
  const { active_workspace } = await bootstrapService.get();
  const workspaceId = active_workspace.workspace_id;
  const domain = usageRangeDates(DEFAULT_USAGE_RANGE);
  const [cards, logs, inbox] = await Promise.all([
    cardService.list(workspaceId),
    usageService.logs({ workspaceId, ...domain, limit: 1000 }),
    inboxService.list({ workspaceId, limit: 20, offset: 0 }),
  ]);

  return (
    <DashboardView
      cards={cards}
      logs={logs.items}
      inbox={[...inbox.user, ...inbox.workspace]}
    />
  );
}
