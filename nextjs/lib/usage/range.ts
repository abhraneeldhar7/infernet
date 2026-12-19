import { format, startOfMonth, subDays } from "date-fns";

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
    return { from: format(selection.from, "yyyy-MM-dd"), to: format(selection.to, "yyyy-MM-dd") };
  }
  const today = format(now, "yyyy-MM-dd");
  if (selection.range === "1h") {
    const fromDate = now.getHours() < 1 ? subDays(now, 1) : now;
    return {
      from: format(fromDate, "yyyy-MM-dd'T'HH:mm"),
      to: format(now, "yyyy-MM-dd'T'HH:mm"),
    };
  }
  if (selection.range === "7d") {
    return { from: format(subDays(now, 7), "yyyy-MM-dd"), to: today };
  }
  if (selection.range === "month") {
    return { from: format(startOfMonth(now), "yyyy-MM-dd"), to: today };
  }
  return { from: today, to: today };
}
