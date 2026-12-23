"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";

import { UsageChart } from "@/components/shared/usage-chart";
import UsageMetricToggle from "@/components/shared/usage-metric-toggle";
import UsageRangeSelector from "@/components/shared/usage-range-selector";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import type { Model, UsageLog, User, UserProvider } from "@/lib/schema";
import type { CardWithUsage } from "@/lib/services/card";
import type { ProviderInfo } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import {
  usageRangeDates,
  type UsageMetric,
  type UsageRangeSelection,
} from "@/lib/usage/range";
import UsageFilters, { type UsageFilterType } from "./usage-filters";
import UsageLogSheet from "./usage-log-sheet";
import UsageLogs from "./usage-logs";

const PAGE_SIZE = 20;

type UsageViewProps = {
  activeWorkspaceId: string;
  initialLogs: UsageLog[];
  initialRange: UsageRangeSelection;
  initialCards: string[];
  initialProviders: string[];
  initialModels: string[];
  initialOpenedId: string | null;
  cards: CardWithUsage[];
  providers: UserProvider[];
  catalogue: ProviderInfo[];
  owners: Record<string, User | null>;
  models: Record<string, Model | null>;
};

export default function UsageView({
  activeWorkspaceId,
  initialLogs,
  initialRange,
  initialCards,
  initialProviders,
  initialModels,
  initialOpenedId,
  cards,
  providers,
  catalogue,
  owners,
  models,
}: UsageViewProps) {
  const [logs, setLogs] = useState(initialLogs);
  const [range, setRange] = useState(initialRange);
  const [chartRange, setChartRange] = useState(initialRange);
  const [metric, setMetric] = useState<UsageMetric>("tokens");
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<Record<UsageFilterType, string[]>>({
    card: initialCards,
    provider: initialProviders,
    model: initialModels,
  });
  const [page, setPage] = useState(1);
  const [openedId, setOpenedId] = useState(initialOpenedId);

  useEffect(() => {
    const params = new URLSearchParams();
    if (range.kind === "preset") {
      if (range.range !== "today") params.set("range", range.range);
    } else {
      params.set("range", "custom");
      params.set("from", format(range.from, "yyyy-MM-dd"));
      params.set("to", format(range.to, "yyyy-MM-dd"));
    }
    for (const type of ["card", "provider", "model"] as const) {
      if (filters[type].length) params.set(type, filters[type].join(","));
    }
    if (openedId) params.set("log", openedId);
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      query ? `${window.location.pathname}?${query}` : window.location.pathname,
    );
  }, [range, filters, openedId]);

  const handleRangeChange = async (nextRange: UsageRangeSelection) => {
    setRange(nextRange);
    setLoading(true);
    try {
      const data = await usageService.logs({
        workspaceId: activeWorkspaceId,
        ...usageRangeDates(nextRange),
      });
      setLogs(data);
      setChartRange(nextRange);
      setPage(1);
      setOpenedId(null);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (type: UsageFilterType, values: string[]) => {
    const next: Record<UsageFilterType, string[]> = { card: [], provider: [], model: [] };
    next[type] = values;
    setFilters(next);
    setPage(1);
    setOpenedId(null);
  };

  const activeFilterType: UsageFilterType | null = filters.card.length
    ? "card"
    : filters.provider.length
      ? "provider"
      : filters.model.length
        ? "model"
        : null;

  const providerById = new Map(providers.map((provider) => [provider.provider_id, provider]));
  const cardById = new Map(cards.map((card) => [card.card_id, card]));

  const providerLabel = (provider: UserProvider) =>
    catalogue.find(({ provider_data }) => provider_data.key === provider.provider_key)
      ?.provider_data.label ?? provider.name;

  const modelKey = (providerId: string, modelId: string) => `${providerId}|${modelId}`;

  const cardOptions = cards.map((card) => ({ value: card.card_id, label: card.name }));
  const providerOptions = providers.map((provider) => ({
    value: provider.provider_id,
    label: providerLabel(provider),
  }));
  const modelOptions = Array.from(
    new Map(
      logs.map(
        (log) =>
          [log.model_id, models[modelKey(log.provider_id, log.model_id)]?.display_name ?? log.model_id] as const,
      ),
    ),
  ).map(([value, label]) => ({ value, label }));

  const filteredLogs = logs.filter(
    (log) =>
      (!filters.card.length || filters.card.includes(log.card_id)) &&
      (!filters.provider.length || filters.provider.includes(log.provider_id)) &&
      (!filters.model.length || filters.model.includes(log.model_id)),
  );

  const pageCount = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pagedLogs = filteredLogs.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const openedLog = filteredLogs.find((log) => log.usage_id === openedId) ?? null;
  const openedProvider = openedLog ? (providerById.get(openedLog.provider_id) ?? null) : null;

  return (
    <div className="content-max mx-auto pb-20">
      <UsageRangeSelector value={range} onChange={handleRangeChange} />

      <div className="mt-4">
        <UsageFilters
          active={activeFilterType}
          cardOptions={cardOptions}
          providerOptions={providerOptions}
          modelOptions={modelOptions}
          selected={filters}
          onChange={handleFilterChange}
        />
      </div>

      <div className="mt-5 space-y-10">
        <div className="flex justify-between">
          <div className="flex items-center gap-2">
            <Label>Usage</Label>
            {loading && <Spinner size={14} />}
          </div>
          <UsageMetricToggle value={metric} onChange={setMetric} />
        </div>
        <UsageChart logs={filteredLogs} metric={metric} range={chartRange} />
      </div>

      <div className="mt-20 space-y-3">
        <Label>Logs</Label>

        {filteredLogs.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">No usage in this range.</p>
        ) : (
          <UsageLogs
            logs={pagedLogs}
            providers={providers}
            catalogue={catalogue}
            owners={owners}
            models={models}
            onOpen={(log) => setOpenedId(log.usage_id)}
          />
        )}

        {pageCount > 1 && (
          <div className="flex items-center justify-end gap-2">
            <span className="text-xs text-muted-foreground">
              Page {currentPage} of {pageCount}
            </span>
            <Button
              size="xs"
              variant="ghost"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Previous
            </Button>
            <Button
              size="xs"
              variant="ghost"
              disabled={currentPage === pageCount}
              onClick={() => setPage(currentPage + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </div>

      <UsageLogSheet
        log={openedLog}
        providerLabel={openedProvider ? providerLabel(openedProvider) : ""}
        cardName={openedLog ? (cardById.get(openedLog.card_id)?.name ?? "") : ""}
        model={openedLog ? (models[modelKey(openedLog.provider_id, openedLog.model_id)] ?? null) : null}
        onClose={() => setOpenedId(null)}
      />
    </div>
  );
}
