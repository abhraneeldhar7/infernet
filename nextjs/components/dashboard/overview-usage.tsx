"use client";

import { useState } from "react";

import UsageRangeSelector from "@/components/shared/usage-range-selector";
import { usageService, type UsageLogDetails } from "@/lib/services/usage";
import UsageChartView from "@/components/dashboard/usage/usage-chart-view";
import {
  DEFAULT_USAGE_RANGE,
  usageRangeDates,
  type UsageRangeSelection,
} from "@/lib/usage/range";

type OverviewUsageProps = {
  workspaceId: string;
  initialLogs: UsageLogDetails[];
};

export default function OverviewUsage({ workspaceId, initialLogs }: OverviewUsageProps) {
  const [range, setRange] = useState<UsageRangeSelection>(DEFAULT_USAGE_RANGE);
  const [logs, setLogs] = useState(initialLogs);
  const [loading, setLoading] = useState(false);

  const handleRangeChange = (nextRange: UsageRangeSelection) => {
    setRange(nextRange);
    setLoading(true);
    void usageService
      .logs({
        workspaceId,
        ...usageRangeDates(nextRange),
        limit: 1000,
      })
      .then((result) => {
        setLogs(result.items);
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  return (
    <>
      <UsageRangeSelector value={range} onChange={handleRangeChange} />
      <UsageChartView logs={logs} range={range} loading={loading} />
    </>
  );
}
