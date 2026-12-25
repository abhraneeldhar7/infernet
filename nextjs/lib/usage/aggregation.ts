import { startOfDay, startOfMonth } from "date-fns";

import type { TokenLimitWindow } from "@/lib/schema";
import type { UsageLogDetails } from "@/lib/services/usage";
import { usageRangeDates, type UsageRangeSelection } from "./range";

export function filterUsageForSelection(
  logs: UsageLogDetails[],
  selection: UsageRangeSelection,
  now: Date = new Date(),
): UsageLogDetails[] {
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

export function dashboardUsageDates(
  selection: UsageRangeSelection,
  now: Date = new Date(),
): { from: string; to: string } {
  return usageRangeDates(selection, now);
}
