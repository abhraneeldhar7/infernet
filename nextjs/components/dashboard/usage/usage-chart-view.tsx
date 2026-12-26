"use client";

import { useState } from "react";

import { UsageChartSkeleton } from "@/components/skeletons/usage-view-skeleton";
import { UsageChart } from "@/components/shared/usage-chart";
import UsageMetricToggle from "@/components/shared/usage-metric-toggle";
import type { UsageLogDetails } from "@/lib/services/usage";
import type { UsageMetric, UsageRangeSelection } from "@/lib/usage/range";

type UsageChartViewProps = {
  logs: UsageLogDetails[];
  range: UsageRangeSelection;
  loading?: boolean;
};

export default function UsageChartView({ logs, range, loading }: UsageChartViewProps) {
  const [metric, setMetric] = useState<UsageMetric>("tokens");

  if (loading) {
    return <UsageChartSkeleton />;
  }

  const total = logs.reduce(
    (sum, log) => sum + (metric === "tokens" ? log.total_tokens : log.cost_usd),
    0,
  );
  const totalLabel =
    metric === "tokens"
      ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(total)
      : `$${total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="mt-5 space-y-10">
      <div className="flex justify-between">
        <div className="flex gap-2">
          <div className="space-y-2">
            <div className="flex">
              <p className="font-bold leading-none text-2xl">{totalLabel}</p>
            </div>
            <p className="text-muted-foreground">
              {metric === "tokens" ? "tokens used" : "used"}
            </p>
          </div>
        </div>
        <UsageMetricToggle value={metric} onChange={setMetric} />
      </div>
      <UsageChart logs={logs} metric={metric} range={range} />
    </div>
  );
}
