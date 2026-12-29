"use client";

import { useRef, useState } from "react";

import UsageRangeSelector from "@/components/usage/usage-range-selector";
import type { UsageLog } from "@/lib/entity";
import { usageService } from "@/lib/services/usage";
import UsageChartView from "@/components/usage/usage-chart-view";
import {
  DEFAULT_USAGE_RANGE,
  usageRangeDates,
  type UsageRangeSelection,
} from "@/lib/usage/range";

type UsageOverviewProps = {
  workspaceId: string;
  initialLogs: UsageLog[];
  providerId?: string;
};

export default function UsageOverview({
  workspaceId,
  initialLogs,
  providerId,
}: UsageOverviewProps) {
  const [range, setRange] = useState<UsageRangeSelection>(DEFAULT_USAGE_RANGE);
  const [logs, setLogs] = useState(initialLogs);
  const [usageLoading, setUsageLoading] = useState(false);
  const requestId = useRef(0);

  const handleRangeChange = (nextRange: UsageRangeSelection) => {
    const id = ++requestId.current;
    setRange(nextRange);
    setUsageLoading(true);
    void usageService
      .logs({
        workspaceId,
        providerIds: providerId ? [providerId] : undefined,
        ...usageRangeDates(nextRange),
        limit: 1000,
      })
      .then((result) => {
        if (requestId.current !== id) return;
        setLogs(result.items);
      })
      .catch((err) => {
        if (requestId.current !== id) return;
        console.error(err);
      })
      .finally(() => {
        if (requestId.current !== id) return;
        setUsageLoading(false);
      });
  };

  return (
    <>
      <UsageRangeSelector value={range} onChange={handleRangeChange} />
      <UsageChartView logs={logs} range={range} loading={usageLoading} />
    </>
  );
}
