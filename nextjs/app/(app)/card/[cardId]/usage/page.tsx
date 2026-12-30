"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import UsageView from "@/components/usage/usage-view";
import { useDashboard } from "@/components/context/dashboard-provider";
import { usageService } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";
import { resolveUsageLogs } from "@/lib/usage/resolve";
import type { UsageLogDetails } from "@/lib/services/usage";
import ScrollToTop from "@/components/shared/scrollToTop";
import CardUsageLoading from "./loading";

export default function CardUsagePage() {
  const params = useParams();
  const cardId = typeof params.cardId === "string" ? params.cardId : "";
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
    if (!cardId || !activeWorkspace) {
      setUsageLoading(false);
      return;
    }
    let active = true;
    const workspaceId = activeWorkspace.workspace_id;
    const timeRange = usageRangeDates(DEFAULT_USAGE_RANGE);
    void Promise.all([
      getCardsForWorkspace(),
      getConnectedProviders(),
      getMembers(workspaceId),
      usageService.logs({
        workspaceId,
        cardIds: [cardId],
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
  }, [cardId, activeWorkspace]);

  if (usageLoading) {
    return (
      <>
        <ScrollToTop />
        <CardUsageLoading />
      </>
    );
  }

  return <UsageView initialLogs={logs} initialTotal={total} />;
}
