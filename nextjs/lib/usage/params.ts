import { format } from "date-fns";

import {
  DEFAULT_USAGE_RANGE,
  type UsageRangePreset,
  type UsageRangeSelection,
} from "@/lib/usage/range";

export type RangeSearchParams = {
  range?: string;
  from?: string;
  to?: string;
};

function parseDate(value?: string): Date | null {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseRange(params: RangeSearchParams): UsageRangeSelection {
  if (params.range === "custom") {
    const from = parseDate(params.from);
    const to = parseDate(params.to);
    if (from && to && from <= to) return { kind: "custom", from, to };
    return DEFAULT_USAGE_RANGE;
  }
  const presets: UsageRangePreset[] = ["1h", "today", "7d", "month"];
  if (params.range && presets.includes(params.range as UsageRangePreset)) {
    return { kind: "preset", range: params.range as UsageRangePreset };
  }
  return DEFAULT_USAGE_RANGE;
}

export function parseSelection(value?: string): string[] {
  if (!value) return [];
  return value.split(",").filter(Boolean);
}

export function applyRangeParams(params: URLSearchParams, range: UsageRangeSelection) {
  if (range.kind === "preset") {
    if (range.range !== "today") params.set("range", range.range);
  } else {
    params.set("range", "custom");
    params.set("from", format(range.from, "yyyy-MM-dd"));
    params.set("to", format(range.to, "yyyy-MM-dd"));
  }
}

export function parsePage(value?: string): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}
