import { format, isValid, parse, startOfMonth, subDays } from "date-fns";

export type UsageMetric = "tokens" | "usd";

export type UsageRangePreset = "1h" | "today" | "7d" | "month";

export type UsageRangeSelection =
  | { kind: "preset"; range: UsageRangePreset }
  | { kind: "custom"; from: Date; to: Date };

export const DEFAULT_USAGE_RANGE: UsageRangeSelection = {
  kind: "preset",
  range: "today",
};

export type UsageRangeParams = {
  range?: string | string[];
  from?: string | string[];
  to?: string | string[];
};

const PRESETS: UsageRangePreset[] = ["1h", "today", "7d", "month"];

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseDate(value: string | undefined): Date | null {
  if (!value) return null;
  const parsed = parse(value, "yyyy-MM-dd", new Date());
  return isValid(parsed) ? parsed : null;
}

export function parseUsageRange(params: UsageRangeParams): UsageRangeSelection {
  const range = first(params.range);
  if (range === "custom") {
    const from = parseDate(first(params.from));
    const to = parseDate(first(params.to));
    if (from && to && from <= to) {
      return { kind: "custom", from, to };
    }
    return DEFAULT_USAGE_RANGE;
  }
  if (range && (PRESETS as string[]).includes(range)) {
    return { kind: "preset", range: range as UsageRangePreset };
  }
  return DEFAULT_USAGE_RANGE;
}

export function rangeToQuery(range: UsageRangeSelection): Record<string, string> {
  if (range.kind === "custom") {
    return {
      range: "custom",
      from: format(range.from, "yyyy-MM-dd"),
      to: format(range.to, "yyyy-MM-dd"),
    };
  }
  return { range: range.range };
}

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
    return { from: format(fromDate, "yyyy-MM-dd"), to: today };
  }
  if (selection.range === "7d") {
    return { from: format(subDays(now, 7), "yyyy-MM-dd"), to: today };
  }
  if (selection.range === "month") {
    return { from: format(startOfMonth(now), "yyyy-MM-dd"), to: today };
  }
  return { from: today, to: today };
}
