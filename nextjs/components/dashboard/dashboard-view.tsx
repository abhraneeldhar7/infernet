"use client";

import { useState } from "react";

import { UsageChart } from "@/components/shared/usage-chart";
import UsageMetricToggle from "@/components/shared/usage-metric-toggle";
import UsageRangeSelector from "@/components/shared/usage-range-selector";
import { Label } from "@/components/ui/label";
import type { ProviderInfo } from "@/lib/services/provider";
import type { InboxItem, User, UserProvider, UsageLog } from "@/lib/schema";
import type { CardWithNames } from "@/lib/services/card";
import { usageService } from "@/lib/services/usage";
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
import { Spinner } from "../ui/spinner";
import RecentRequests from "./recent-requests";
import RecentInbox from "./recent-inbox";

type DashboardViewProps = {
  activeWorkspaceId: string;
  workspaceLogoUrl: string | null;
  availableCards: CardWithNames[];
  availablePools: UserProvider[];
  catalogue: ProviderInfo[];
  logs: UsageLog[];
  recentRequests: UsageLog[];
  recentInbox: InboxItem[];
  user: User | null;
};

export default function DashboardView({
  activeWorkspaceId,
  workspaceLogoUrl,
  availableCards: initialAvailableCards,
  availablePools: initialAvailablePools,
  catalogue: initialCatalogue,
  logs: initialLogs,
  recentRequests,
  recentInbox,
  user,
}: DashboardViewProps) {
  const [availableCards, setAvailableCards] = useState(initialAvailableCards);
  const [availablePools, setAvailablePools] = useState(initialAvailablePools);
  const [catalogue] = useState(initialCatalogue);
  const [logs, setLogs] = useState(initialLogs);
  const [range, setRange] = useState<UsageRangeSelection>(DEFAULT_USAGE_RANGE);
  const [chartRange, setChartRange] = useState<UsageRangeSelection>(DEFAULT_USAGE_RANGE);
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
      setChartRange(nextRange);
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingUsage(false);
    }
  };

  const total = logs.reduce(
    (sum, log) => sum + (metric === "tokens" ? log.total_tokens : log.cost_usd),
    0,
  );
  const totalLabel =
    metric === "tokens"
      ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(total)
      : `$${total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (<div className="content-max mx-auto">


    <div className="md:h-15 sticky top-28 md:top-30 z-5">
      <UsageRangeSelector value={range} onChange={handleRangeChange} />
    </div>

    <div className="mt-5 md:mt-0 space-y-10">
      <div className="flex justify-between">
        <div className="flex gap-2">
          <div className="">
            <p className="font-bold text-2xl">{totalLabel}</p>
            <p className="text-muted-foreground">{metric === "tokens" ? "tokens used" : "used"} {loadingUsage && <Spinner className="inline" size={14} />}</p>
          </div>

        </div>
        <UsageMetricToggle value={metric} onChange={setMetric} />
      </div>
      {recentRequests.length > 0 &&
        <UsageChart logs={logs} metric={metric} range={chartRange} />
      }
    </div>


    <div className="mt-20 grid md:grid-cols-2 grid-cols-1 gap-10">

      <RecentRequests logs={recentRequests} providers={availablePools} />
      <RecentInbox items={recentInbox} user={user} workspaceLogoUrl={workspaceLogoUrl} />

    </div>


    {/* <CardEmptyState onCreateCardClick={() => setCreateDialogOpen(true)} /> */}


    <div className="mt-20 space-y-3 md:space-y-5">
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
