"use client";

import { useState } from "react";

import AccessCard from "@/components/access-card/access-card";
import StatCard from "@/components/shared/stat-card";
import { UsageChart } from "@/components/shared/usage-chart";
import UsageMetricToggle from "@/components/shared/usage-metric-toggle";
import UsageRangeSelector from "@/components/shared/usage-range-selector";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { ProviderInfo } from "@/lib/services/provider";
import type { UsageLog, UserProvider } from "@/lib/schema";
import type { CardWithNames } from "@/lib/services/card";
import { usageService } from "@/lib/services/usage";
import { formatNumber } from "@/lib/utils";
import DashboardEmptyUsage from "@/components/dashboard/empty-states/Dashboard-empty-usage";
import ConnectProviderEmptyState from "@/components/dashboard/empty-states/connect-provider-empty-state";
import {
  DEFAULT_USAGE_RANGE,
  usageRangeDates,
  type UsageMetric,
  type UsageRangeSelection,
} from "@/lib/usage/range";

type DashboardViewProps = {
  activeWorkspaceId: string;
  availableCards: CardWithNames[];
  availablePools: UserProvider[];
  catalogue: ProviderInfo[];
  logs: UsageLog[];
};

function formatUsd(value: number): string {
  return value.toLocaleString("en-US", {
    maximumFractionDigits: 1,
  });
}

function totalTokens(logs: UsageLog[]): number {
  return logs.reduce((total, log) => total + log.total_tokens, 0);
}

function totalCost(logs: UsageLog[]): number {
  return logs.reduce((total, log) => total + log.cost_usd, 0);
}

function requestCount(logs: UsageLog[]): number {
  return logs.length;
}

function poolCount(availablePools: UserProvider[]): number {
  return availablePools.length;
}


export default function DashboardView({
  activeWorkspaceId,
  availableCards: initialAvailableCards,
  availablePools: initialAvailablePools,
  catalogue: initialCatalogue,
  logs: initialLogs,
}: DashboardViewProps) {
  const [availableCards] = useState(initialAvailableCards);
  const [availablePools] = useState(initialAvailablePools);
  const [catalogue] = useState(initialCatalogue);
  const [logs, setLogs] = useState(initialLogs);
  const [range, setRange] = useState<UsageRangeSelection>(DEFAULT_USAGE_RANGE);
  const [metric, setMetric] = useState<UsageMetric>("tokens");
  const [loadingUsage, setLoadingUsage] = useState(false);

  const handleRangeChange = async (nextRange: UsageRangeSelection) => {
    setRange(nextRange);
    setLoadingUsage(true);
    try {
      const data = await usageService.logs({
        workspaceId: activeWorkspaceId,
        ...usageRangeDates(nextRange),
      });
      setLogs(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingUsage(false);
    }
  };

  return (<div className="content-max mx-auto">

    {requestCount(logs) == 0 ?
      <ConnectProviderEmptyState availablePools={availablePools} catalogue={catalogue} />

      : <>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard value={formatNumber(totalTokens(logs))} label="tokens used" loading={loadingUsage} />
          <StatCard value={formatUsd(totalCost(logs))} label="USD" loading={loadingUsage} />
          <StatCard
            value={requestCount(logs).toLocaleString("en-US")}
            label="Requests"
            loading={loadingUsage}
          />
          <StatCard value={poolCount(availablePools).toLocaleString("en-US")} label="Providers" />
        </div>

        <div className="mt-3 h-15">
          <UsageRangeSelector value={range} onChange={handleRangeChange} />
        </div>
      </>
    }

    {totalTokens(logs) == 0 ?
      <DashboardEmptyUsage />
      :
      <div className="mt-10 space-y-10">
        <div className="flex justify-between">
          <Label>Usage</Label>
          <UsageMetricToggle value={metric} onChange={setMetric} />
        </div>
        <UsageChart logs={logs} metric={metric} range={range} />
      </div>
    }

    <div className="mt-20 space-y-3 md:space-y-5">
      <div className="flex gap-5 items-start justify-between"><Label>Cards</Label>
        <Button>Create Card</Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {availableCards.map((card, index) => (
          <AccessCard
            key={card.card_id}
            card={card}
            className={index === 0 ? "flex-1" : undefined}
          />
        ))}
      </div>
    </div>
  </div>);
}
