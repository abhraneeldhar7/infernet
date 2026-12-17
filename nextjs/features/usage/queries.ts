import "server-only";

import { cache } from "react";
import { format, startOfDay, startOfMonth } from "date-fns";

import { getShellData } from "@/features/workspaces/queries";
import type { CardWithNames, UsageMetric } from "@/lib/api/types";
import type { UsageLog } from "@/lib/schema";
import { cardService } from "@/lib/services/card";
import { providerService } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import {
  filterUsageForSelection,
  summarizeUsage,
  usedTokensForCardWindow,
  type UsageSummary,
} from "./aggregation";
import { parseUsageRange, usageRangeDates } from "./range";
import type { UsageRangeSelection } from "@/lib/api/types";

export type DashboardCard = CardWithNames & {
  usage?: { usedTokens: number };
};

export type DashboardData = {
  cards: DashboardCard[];
  providersCount: number;
  logs: UsageLog[];
  summary: UsageSummary;
  range: UsageRangeSelection;
  metric: UsageMetric;
};

export type DashboardSearchParams = {
  range?: string | string[];
  from?: string | string[];
  to?: string | string[];
  metric?: string | string[];
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseMetric(value: string | string[] | undefined): UsageMetric {
  return first(value) === "usd" ? "usd" : "tokens";
}

export const getDashboardData = cache(
  async (params: DashboardSearchParams): Promise<DashboardData> => {
    const range = parseUsageRange(params);
    const metric = parseMetric(params.metric);
    const { activeWorkspace } = await getShellData();

    if (!activeWorkspace) {
      return {
        cards: [],
        providersCount: 0,
        logs: [],
        summary: { totalTokens: 0, totalCost: 0, requestCount: 0 },
        range,
        metric,
      };
    }

    const now = new Date();
    const workspaceId = activeWorkspace.workspace_id;
    const dates = usageRangeDates(range, now);

    const [logs, cards, providers] = await Promise.all([
      usageService.logs({ workspaceId, ...dates }),
      cardService.list(workspaceId),
      providerService.list(workspaceId),
    ]);

    const trackedCards = cards.filter((card) => card.token_limit !== null);
    let cardLogs: UsageLog[] = [];
    if (trackedCards.length > 0) {
      const hasMonthWindow = trackedCards.some(
        (card) => card.token_limit_window === "month",
      );
      const start = hasMonthWindow ? startOfMonth(now) : startOfDay(now);
      cardLogs = await usageService.logs({
        workspaceId,
        from: format(start, "yyyy-MM-dd"),
        to: format(now, "yyyy-MM-dd"),
      });
    }

    const resolvedCards: DashboardCard[] = cards.map((card) => {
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

    return {
      cards: resolvedCards,
      providersCount: providers.length,
      logs: filteredLogs,
      summary: summarizeUsage(filteredLogs),
      range,
      metric,
    };
  },
);
