"use client";

import { useEffect, useState } from "react";
import CardsSection from "@/components/cards/cards-section";
import UsageOverview from "@/components/usage/usage-overview";
import RecentInbox from "@/components/inbox/recent-inbox";
import RecentRequests from "@/components/usage/recent-requests";
import { useDashboard } from "@/components/context/dashboard-provider";
import { usageService } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";
import type { UsageLogDetails } from "@/lib/services/usage";
import DashboardLoading from "./loading";

export default function DashboardPage() {
  const {
    activeWorkspace,
    user,
    getCardsForWorkspace,
    getInboxForWorkspace,
    getCardsForWorkspaceCache,
    getInboxCache,
    isLoadingCards,
    isLoadingInbox,
    resolveUsageLogs,
  } = useDashboard();
  const [logs, setLogs] = useState<UsageLogDetails[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);

  useEffect(() => {
    if (!activeWorkspace) {
      setLogsLoading(false);
      return;
    }
    let active = true;
    const workspaceId = activeWorkspace.workspace_id;
    const timeRange = usageRangeDates(DEFAULT_USAGE_RANGE);

    void Promise.all([
      getCardsForWorkspace(),
      getInboxForWorkspace(workspaceId),
      usageService.logs({ workspaceId, ...timeRange, limit: 1000 }),
    ])
      .then(([, , logsRes]) => resolveUsageLogs(logsRes.items))
      .then((resolvedLogs) => {
        if (!active) return;
        setLogs(resolvedLogs);
        setLogsLoading(false);
      })
      .catch(() => {
        if (active) setLogsLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspace, user]);

  if (logsLoading || isLoadingCards || isLoadingInbox) {
    return <DashboardLoading />;
  }

  const workspaceId = activeWorkspace?.workspace_id;
  const cards = getCardsForWorkspaceCache() ?? [];
  const inboxRes = getInboxCache();
  const inbox = [...(inboxRes?.user ?? []), ...(inboxRes?.workspace ?? [])];

  return (
    <div className="content-max mx-auto">
      <UsageOverview workspaceId={workspaceId ?? ""} initialLogs={logs} />
      <div className="mt-20 grid md:grid-cols-2 grid-cols-1 gap-10">
        <RecentRequests logs={logs} />
        <RecentInbox items={inbox} />
      </div>

      <CardsSection cards={cards} />
    </div>
  );
}
