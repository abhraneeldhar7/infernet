import { startOfDay, startOfMonth } from "date-fns";

import type { UsageRangeSelection } from "@/lib/api/types";
import type { UsageLog, TokenLimitWindow } from "@/lib/schema";
import { usageRangeDates } from "./range";

export type UsageSummary = {
  totalTokens: number;
  totalCost: number;
  requestCount: number;
};

export function summarizeUsage(logs: UsageLog[]): UsageSummary {
  return logs.reduce(
    (summary, log) => ({
      totalTokens: summary.totalTokens + log.total_tokens,
      totalCost: summary.totalCost + log.cost_usd,
      requestCount: summary.requestCount + 1,
    }),
    { totalTokens: 0, totalCost: 0, requestCount: 0 },
  );
}

export function filterUsageForSelection(
  logs: UsageLog[],
  selection: UsageRangeSelection,
  now: Date = new Date(),
): UsageLog[] {
  if (selection.kind === "preset" && selection.range === "1h") {
    const cutoff = now.getTime() - 60 * 60 * 1000;
    const end = now.getTime();
    return logs.filter((log) => {
      const createdAt = new Date(log.created_at).getTime();
      return createdAt >= cutoff && createdAt <= end;
    });
  }
  if (selection.kind === "custom") {
    const from = new Date(selection.from);
    from.setHours(0, 0, 0, 0);
    const to = new Date(selection.to);
    to.setHours(23, 59, 59, 999);
    return logs.filter((log) => {
      const createdAt = new Date(log.created_at).getTime();
      return createdAt >= from.getTime() && createdAt <= to.getTime();
    });
  }
  return logs;
}

export function cardLimitUsageDates(
  window: TokenLimitWindow | null,
  now: Date = new Date(),
): { from: string; to: string } {
  const start = window === "month" ? startOfMonth(now) : startOfDay(now);
  return {
    from: start.toISOString().slice(0, 10),
    to: now.toISOString().slice(0, 10),
  };
}

export function usedTokensForCardWindow(
  logs: UsageLog[],
  cardId: string,
  window: TokenLimitWindow | null,
  now: Date = new Date(),
): number {
  const start = window === "month" ? startOfMonth(now) : startOfDay(now);
  const startMs = start.getTime();
  return logs.reduce((total, log) => {
    if (log.card_id !== cardId) return total;
    if (new Date(log.created_at).getTime() < startMs) return total;
    return total + log.total_tokens;
  }, 0);
}

export function dashboardUsageDates(
  selection: UsageRangeSelection,
  now: Date = new Date(),
): { from: string; to: string } {
  return usageRangeDates(selection, now);
}
