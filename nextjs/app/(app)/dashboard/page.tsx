import { notFound } from "next/navigation";
import { format, startOfDay, startOfMonth } from "date-fns";

import DashboardView from "@/components/dashboard/dashboard-view";
import { cardService } from "@/lib/services/card";
import { providerService } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import { workspaceService } from "@/lib/services/workspace";
import type { UsageLog } from "@/lib/schema";
import {
  summarizeUsage,
  filterUsageForSelection,
  usedTokensForCardWindow,
} from "@/lib/usage/aggregation";
import { usageRangeDates, type UsageMetric, type UsageRangeSelection } from "@/lib/usage/range";

// export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; metric?: string }>;
}) {
  const { range: rangeParam, metric: metricParam } = await searchParams;
  const { active: workspace } = await workspaceService.active();
  if (!workspace) {
    notFound();
  }

  const range: UsageRangeSelection = {
    kind: "preset",
    range: (rangeParam ?? "today") as any,
  };
  const metric: UsageMetric = (metricParam ?? "tokens") as UsageMetric;

  const now = new Date();
  const dates = usageRangeDates(range, now);

  const [cards, providerList, logs] = await Promise.all([
    cardService.list(workspace.workspace_id),
    providerService.list(workspace.workspace_id),
    usageService.logs({
      workspaceId: workspace.workspace_id,
      from: dates.from,
      to: dates.to,
    }),
  ]);

  const trackedCards = cards.filter((card) => card.token_limit !== null);
  let cardLogs: UsageLog[] = [];
  if (trackedCards.length > 0) {
    const hasMonthWindow = trackedCards.some(
      (card) => card.token_limit_window === "month",
    );
    const start = hasMonthWindow ? startOfMonth(now) : startOfDay(now);
    cardLogs = await usageService.logs({
      workspaceId: workspace.workspace_id,
      from: format(start, "yyyy-MM-dd"),
      to: format(now, "yyyy-MM-dd"),
    });
  }

  const resolvedCards = cards.map((card) => {
    if (card.token_limit === null) {
      return card;
    }
    return {
      ...card,
      usage: {
        usedTokens: usedTokensForCardWindow(
          cardLogs,
          card.card_id,
          card.token_limit_window,
          now,
        ),
      },
    };
  });

  const filteredLogs = filterUsageForSelection(logs, range, now);
  const summary = summarizeUsage(filteredLogs);

  return (
    <DashboardView
      cards={resolvedCards}
      providersCount={providerList.length}
      logs={filteredLogs}
      summary={summary}
      range={range}
      metric={metric}
    />
  );
}
