"use client";

import { useEffect, useState } from "react";
import UsageView from "@/components/usage/usage-view";
import { useDashboard } from "@/components/context/dashboard-provider";
import { usageService } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";
import { resolveUsageLogs } from "@/lib/usage/resolve";
import type { UsageLogDetails } from "@/lib/services/usage";
import { UsageViewSkeleton } from "@/components/usage/usage-view-skeleton";
import ScrollToTop from "@/components/shared/scrollToTop";

export default function UsagePage() {
  const {
    activeWorkspace,
    getCardsForWorkspace,
    getConnectedProviders,
    getMembers,
    getModelById,
  } = useDashboard();
  const [logs, setLogs] = useState<UsageLogDetails[]>([]);
  const [total, setTotal] = useState(0);
  const [usageLoading, setUsageLoading] = useState(true);

  useEffect(() => {
    if (!activeWorkspace) return;
    let active = true;
    const workspaceId = activeWorkspace.workspace_id;
    const timeRange = usageRangeDates(DEFAULT_USAGE_RANGE);
    setUsageLoading(true);
    void Promise.all([
      getCardsForWorkspace(),
      getConnectedProviders(),
      getMembers(workspaceId),
      usageService.logs({
        workspaceId,
        ...timeRange,
        limit: 1000,
      }),
    ])
      .then(([cardsData, providersData, membersData, result]) =>
        resolveUsageLogs(result.items, {
          cards: cardsData,
          providers: providersData,
          members: membersData,
          getModelById,
        }).then((resolvedLogs) => {
          if (!active) return;
          setLogs(resolvedLogs);
          setTotal(result.total);
          setUsageLoading(false);
        }),
      )
      .catch(() => {
        if (active) setUsageLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspace]);

  if (usageLoading || !activeWorkspace) {
    return (
      <>
        <ScrollToTop />
        <UsageViewSkeleton />
      </>
    );
  }

  return <UsageView initialLogs={logs} initialTotal={total} />;
}
