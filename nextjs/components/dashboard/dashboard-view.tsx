"use client";

import { useState } from "react";

import StatCard from "@/components/shared/stat-card";
import { UsageChart } from "@/components/shared/usage-chart";
import UsageMetricToggle from "@/components/shared/usage-metric-toggle";
import UsageRangeSelector from "@/components/shared/usage-range-selector";
import { Label } from "@/components/ui/label";
import type { ProviderInfo } from "@/lib/services/provider";
import type { UserProvider, UsageLog } from "@/lib/schema";
import type { CardWithNames } from "@/lib/services/card";
import { usageService } from "@/lib/services/usage";
import { formatNumber } from "@/lib/utils";
import ProviderEmptyState from "@/components/dashboard/empty-states/provider-empty-state";
import {
  DEFAULT_USAGE_RANGE,
  usageRangeDates,
  type UsageMetric,
  type UsageRangeSelection,
} from "@/lib/usage/range";
import CardEmptyState from "./empty-states/card-empty-state";
import CreateCardDialog from "@/components/dashboard/cards/create-card-dialog";
import { Button } from "@/components/ui/button";
import AccessCard from "@/components/access-card/access-card";
import { useDismissible } from "@/hooks/use-dismissible";
import StatLineText from "../shared/stat-line-text";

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
  const [availableCards, setAvailableCards] = useState(initialAvailableCards);
  const [availablePools, setAvailablePools] = useState(initialAvailablePools);
  const [catalogue] = useState(initialCatalogue);
  const [logs, setLogs] = useState(initialLogs);
  const [range, setRange] = useState<UsageRangeSelection>(DEFAULT_USAGE_RANGE);
  const [metric, setMetric] = useState<UsageMetric>("tokens");
  const [loadingUsage, setLoadingUsage] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const { visible: connectProviderVisible, dismiss: dismissConnectProvider } = useDismissible("dashboard-connect-providers");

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

    {requestCount(logs) == 0 && connectProviderVisible ?
      <ProviderEmptyState availablePools={availablePools} catalogue={catalogue} onDismiss={dismissConnectProvider} />

      : <div className="space-y-3">
        <div className="md:grid grid-cols-2 md:grid-cols-4 gap-3 hidden">
          <StatCard value={formatNumber(totalTokens(logs))} label="tokens used" loading={loadingUsage} />
          <StatCard value={formatUsd(totalCost(logs))} label="USD" loading={loadingUsage} />
          <StatCard
            value={requestCount(logs).toLocaleString("en-US")}
            label="Requests"
            loading={loadingUsage}
          />
          <StatCard value={poolCount(availablePools).toLocaleString("en-US")} label="Providers" />
        </div>

        <div className="md:h-15">
          <UsageRangeSelector value={range} onChange={handleRangeChange} />
        </div>

        <div className="flex flex-col gap-2 md:hidden mt-4">
          <StatLineText value={formatNumber(totalTokens(logs))} label="tokens used" loading={loadingUsage} />
          <StatLineText value={formatUsd(totalCost(logs))} label="USD" loading={loadingUsage} />
          <StatLineText
            value={requestCount(logs).toLocaleString("en-US")}
            label="Requests"
            loading={loadingUsage}
          />
          <StatLineText value={poolCount(availablePools).toLocaleString("en-US")} label="Providers" />
        </div>

      </div>
    }

    <div className="mt-10 space-y-10">
      <div className="flex justify-between">
        <Label>Usage</Label>
        <UsageMetricToggle value={metric} onChange={setMetric} />
      </div>
      <UsageChart logs={logs} metric={metric} range={range} />
    </div>

    {availableCards.length == 0 ?
      <CardEmptyState onCreateCardClick={() => setCreateDialogOpen(true)} />
      :
      <div className="my-20 space-y-3 md:space-y-5">
        <div className="flex gap-5 items-start justify-between"><Label>Cards</Label>
          <Button onClick={() => setCreateDialogOpen(true)}>Create Card</Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {availableCards.map((card, index) => (
            <AccessCard
              key={card.card_id}
              card={card}
            />
          ))}
        </div>
      </div>
    }

    <CreateCardDialog
      open={createDialogOpen}
      onOpenChange={setCreateDialogOpen}
      activeWorkspaceId={activeWorkspaceId}
      catalogue={catalogue}
      connectedUserProviders={availablePools}
      setConnectedUserProviders={setAvailablePools}
      onComplete={(card: CardWithNames) => {
        setAvailableCards((prev) => [...prev, card]);
        setCreateDialogOpen(false);
      }}
    />
  </div>);
}
