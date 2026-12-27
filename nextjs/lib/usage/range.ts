import { endOfDay, startOfDay, startOfMonth, subDays, subHours } from "date-fns";

export type UsageMetric = "tokens" | "usd";

export type UsageRangePreset = "1h" | "today" | "7d" | "month";

export type UsageRangeSelection =
  | { kind: "preset"; range: UsageRangePreset }
  | { kind: "custom"; from: Date; to: Date };

export const DEFAULT_USAGE_RANGE: UsageRangeSelection = {
  kind: "preset",
  range: "today",
};

export function usageRangeDates(
  selection: UsageRangeSelection,
  now: Date = new Date(),
): { from: string; to: string } {
  if (selection.kind === "custom") {
    return {
      from: startOfDay(selection.from).toISOString(),
      to: endOfDay(selection.to).toISOString(),
    };
  }
  if (selection.range === "1h") {
    return {
      from: subHours(now, 1).toISOString(),
      to: now.toISOString(),
    };
  }
  if (selection.range === "7d") {
    return {
      from: startOfDay(subDays(now, 7)).toISOString(),
      to: endOfDay(now).toISOString(),
    };
  }
  if (selection.range === "month") {
    return {
      from: startOfMonth(now).toISOString(),
      to: endOfDay(now).toISOString(),
    };
  }
  return {
    from: startOfDay(now).toISOString(),
    to: endOfDay(now).toISOString(),
  };
}
