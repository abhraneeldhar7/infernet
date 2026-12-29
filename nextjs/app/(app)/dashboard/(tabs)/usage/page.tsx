"use client";

import { useEffect, useState } from "react";
import UsageView from "@/components/usage/usage-view";
import { useDashboard } from "@/components/context/dashboard-provider";
import { usageService } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";
import type { UsageLogDetails } from "@/lib/services/usage";
import UsageLoading from "./loading";

export default function UsagePage() {
  const { activeWorkspace, resolveUsageLogs } = useDashboard();
  const [logs, setLogs] = useState<UsageLogDetails[]>([]);
  const [total, setTotal] = useState(0);
  const [usageLoading, setUsageLoading] = useState(true);

  useEffect(() => {
    if (!activeWorkspace) {
      setUsageLoading(false);
      return;
    }
    let active = true;
    const workspaceId = activeWorkspace.workspace_id;
    const timeRange = usageRangeDates(DEFAULT_USAGE_RANGE);
    void usageService
      .logs({
        workspaceId,
        ...timeRange,
        limit: 1000,
      })
      .then((result) => resolveUsageLogs(result.items).then((resolvedLogs) => {
        if (!active) return;
        setLogs(resolvedLogs);
        setTotal(result.total);
        setUsageLoading(false);
      }))
      .catch(() => {
        if (active) setUsageLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspace]);

  if (usageLoading) {
    return <UsageLoading />;
  }

  return <UsageView initialLogs={logs} initialTotal={total} />;
}
