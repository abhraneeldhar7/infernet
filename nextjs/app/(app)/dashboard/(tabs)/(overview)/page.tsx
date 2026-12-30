"use client";

import { useEffect, useState } from "react";
import CardsSection from "@/components/cards/cards-section";
import UsageOverview from "@/components/usage/usage-overview";
import RecentInbox from "@/components/inbox/recent-inbox";
import RecentRequests from "@/components/usage/recent-requests";
import {
  CardsSectionSkeleton,
  RecentInboxSkeleton,
  RecentRequestsSkeleton,
} from "@/components/dashboard/overview-skeleton";
import { UsageChartSkeleton, UsageRangeSkeleton } from "@/components/usage/usage-view-skeleton";
import { useDashboard } from "@/components/context/dashboard-provider";
import ScrollToTop from "@/components/shared/scrollToTop";
import { usageService } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";
import { resolveUsageLogs } from "@/lib/usage/resolve";
import type { UsageLogDetails } from "@/lib/services/usage";

export default function DashboardPage() {
  const {
    activeWorkspace,
    cards,
    inbox,
    getCardsForWorkspace,
    getInbox,
    getConnectedProviders,
    getMembers,
    getModelById,
  } = useDashboard();
  const [logs, setLogs] = useState<UsageLogDetails[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);

  useEffect(() => {
    if (!activeWorkspace) return;
    let active = true;
    const workspaceId = activeWorkspace.workspace_id;
    const timeRange = usageRangeDates(DEFAULT_USAGE_RANGE);

    setLogsLoading(true);
    void Promise.all([
      getCardsForWorkspace(),
      getInbox(workspaceId),
      getConnectedProviders(),
      getMembers(workspaceId),
      usageService.logs({ workspaceId, ...timeRange, limit: 1000 }),
    ])
      .then(([cardsData, , providersData, membersData, logsRes]) =>
        resolveUsageLogs(logsRes.items, {
          cards: cardsData,
          providers: providersData,
          members: membersData,
          getModelById,
        }),
      )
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
  }, [activeWorkspace]);

  const workspaceId = activeWorkspace?.workspace_id;
  const usageLoading = logsLoading || !activeWorkspace;

  return (
    <div className="content-max mx-auto">
      {usageLoading ? (
        <>
          <ScrollToTop />
          <UsageRangeSkeleton />
          <UsageChartSkeleton />
        </>
      ) : (
        <UsageOverview workspaceId={workspaceId ?? ""} initialLogs={logs} />
      )}
      <div className="mt-20 grid md:grid-cols-2 grid-cols-1 gap-10">
        {logsLoading ? <RecentRequestsSkeleton /> : <RecentRequests logs={logs} />}
        {inbox.lastFetched === null ? (
          <RecentInboxSkeleton />
        ) : (
          <RecentInbox items={inbox.items} />
        )}
      </div>

      {cards.lastFetched === null ? (
        <CardsSectionSkeleton />
      ) : (
        <CardsSection cards={cards.items} />
      )}
    </div>
  );
}
