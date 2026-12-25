"use client";

import { useState } from "react";

import { UsageChart } from "@/components/shared/usage-chart";
import UsageMetricToggle from "@/components/shared/usage-metric-toggle";
import { Label } from "@/components/ui/label";
import { useUserProvider } from "@/components/providers/user-provider";
import { useWorkspaceProvider } from "@/components/providers/workspace-provider";
import type { InboxItem } from "@/lib/entity";
import type { CardDetails } from "@/lib/services/card";
import type { UsageLogDetails } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, type UsageMetric } from "@/lib/usage/range";
import CreateCardDialog from "@/components/dashboard/cards/create-card-dialog";
import { Button } from "@/components/ui/button";
import AccessCard from "@/components/access-card/access-card";
import { Spinner } from "../ui/spinner";
import RecentRequests from "./recent-requests";
import RecentInbox from "./recent-inbox";

type DashboardViewProps = {
  cards: CardDetails[];
  logs: UsageLogDetails[];
  inbox: InboxItem[];
};

export default function DashboardView({
  cards: availableCards,
  logs,
  inbox: recentInbox,
}: DashboardViewProps) {
  const { activeWorkspace } = useWorkspaceProvider();
  const { user } = useUserProvider();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const activeWorkspaceId = activeWorkspace?.workspace_id;
  const workspaceLogoUrl = activeWorkspace?.logo_url ?? null;

  if (!activeWorkspace || !activeWorkspaceId) {
    return null;
  }

  const [metric, setMetric] = useState<UsageMetric>("tokens");
  const range = DEFAULT_USAGE_RANGE;

  const total = logs.reduce(
    (sum, log) => sum + (metric === "tokens" ? log.total_tokens : log.cost_usd),
    0,
  );
  const totalLabel =
    metric === "tokens"
      ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(total)
      : `$${total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="content-max mx-auto">
      <div className="mt-5 md:mt-0 space-y-10">
        <div className="flex justify-between">
          <div className="flex gap-2">
            <div className="">
              <p className="font-bold text-2xl">{totalLabel}</p>
              <p className="text-muted-foreground">
                {metric === "tokens" ? "tokens used" : "used"}
              </p>
            </div>
          </div>
          <UsageMetricToggle value={metric} onChange={setMetric} />
        </div>
        <UsageChart logs={logs} metric={metric} range={range} />
      </div>

      <div className="mt-20 grid md:grid-cols-2 grid-cols-1 gap-10">
        <RecentRequests logs={logs} />
        <RecentInbox items={recentInbox} user={user} workspaceLogoUrl={workspaceLogoUrl} />
      </div>

      <div className="mt-20 space-y-3 md:space-y-5">
        <div className="flex gap-5 items-start justify-between">
          <Label>Cards</Label>
          <Button onClick={() => setCreateDialogOpen(true)}>Create Card</Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {availableCards.map((card) => (
            <AccessCard key={card.card_id} card={card} />
          ))}
        </div>
      </div>

      <CreateCardDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        activeWorkspaceId={activeWorkspaceId}
        catalogue={[]}
        connectedUserProviders={[]}
        onComplete={() => {
          setCreateDialogOpen(false);
        }}
      />
    </div>
  );
}
