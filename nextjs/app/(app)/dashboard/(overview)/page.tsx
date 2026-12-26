import CardsSection from "@/components/dashboard/cards-section";
import OverviewUsage from "@/components/dashboard/overview-usage";
import RecentInbox from "@/components/dashboard/recent-inbox";
import RecentRequests from "@/components/dashboard/recent-requests";
import { bootstrapService } from "@/lib/services/bootstrap";
import { cardService } from "@/lib/services/card";
import { inboxService } from "@/lib/services/inbox";
import { usageService } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";

export default async function DashboardPage() {
  const { user, active_workspace } = await bootstrapService.get();
  const workspaceId = active_workspace.workspace_id;
  const timeRange = usageRangeDates(DEFAULT_USAGE_RANGE);

  const [logs, inbox, cards] = await Promise.all([
    usageService.logs({ workspaceId, ...timeRange, limit: 1000 }),
    inboxService.list({ workspaceId, limit: 20, offset: 0 }),
    cardService.list(workspaceId),
  ]);

  return (
    <div className="content-max mx-auto">
      <OverviewUsage workspaceId={workspaceId} initialLogs={logs.items} />
      <div className="mt-20 grid md:grid-cols-2 grid-cols-1 gap-10">
        <RecentRequests logs={logs.items} />
        <RecentInbox
          items={[...inbox.user, ...inbox.workspace]}
          user={user}
          workspaceLogoUrl={active_workspace?.logo_url ?? null}
        />
      </div>

      <CardsSection cards={cards} workspaceId={workspaceId} />
    </div>
  );
}
