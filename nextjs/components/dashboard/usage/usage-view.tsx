"use client";

import { useEffect, useState } from "react";

import { UsageChart } from "@/components/shared/usage-chart";
import UsageMetricToggle from "@/components/shared/usage-metric-toggle";
import UsageRangeSelector from "@/components/shared/usage-range-selector";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import type { Model } from "@/lib/entity";
import { providerService } from "@/lib/services/provider";
import {
  usageService,
  USAGE_PAGE_SIZE,
  type UsageLogDetails,
} from "@/lib/services/usage";
import {
  DEFAULT_USAGE_RANGE,
  usageRangeDates,
  type UsageMetric,
  type UsageRangeSelection,
} from "@/lib/usage/range";
import UsageLogSheet from "./usage-log-sheet";
import UsageLogs from "./usage-logs";

type UsageViewProps = {
  workspaceId: string;
  providerId?: string;
  cardId?: string;
  initialChartLogs: UsageLogDetails[];
  initialLogs: UsageLogDetails[];
  openId?: string;
};

export default function UsageView({
  workspaceId,
  providerId,
  cardId,
  initialChartLogs,
  initialLogs,
  openId,
}: UsageViewProps) {
  const [range, setRange] = useState<UsageRangeSelection>(DEFAULT_USAGE_RANGE);
  const [page, setPage] = useState(1);
  const [chartLogs, setChartLogs] = useState(initialChartLogs);
  const [logs, setLogs] = useState(initialLogs);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [metric, setMetric] = useState<UsageMetric>("tokens");
  const [selectedLog, setSelectedLog] = useState<UsageLogDetails | null>(null);
  const [selectedModel, setSelectedModel] = useState<Model | null>(null);

  useEffect(() => {
    if (!openId || selectedLog) return;
    const found =
      initialLogs.find((log) => log.usage_id === openId) ??
      initialChartLogs.find((log) => log.usage_id === openId);
    if (found) {
      setSelectedLog(found);
      return;
    }
    const domain = usageRangeDates(range);
    const filters = {
      workspaceId,
      cardIds: cardId ? [cardId] : undefined,
      providerIds: providerId ? [providerId] : undefined,
      ...domain,
    };
    void usageService
      .logs({ ...filters, limit: 1000 })
      .then((result) => {
        const found = result.items.find((log) => log.usage_id === openId);
        if (found) setSelectedLog(found);
      })
      .catch(() => {});
  }, [openId, selectedLog, range, workspaceId, providerId, cardId, initialLogs, initialChartLogs]);

  useEffect(() => {
    if (!selectedLog) {
      setSelectedModel(null);
      return;
    }
    let active = true;
    providerService
      .model(selectedLog.provider_key, selectedLog.model_id)
      .then((model) => {
        if (active) setSelectedModel(model);
      })
      .catch(() => {
        if (active) setSelectedModel(null);
      });
    return () => {
      active = false;
    };
  }, [selectedLog]);

  const loadUsage = async (
    nextRange: UsageRangeSelection,
    nextPage: number,
    reloadChart: boolean,
  ) => {
    const domain = usageRangeDates(nextRange);
    const filters = {
      workspaceId,
      cardIds: cardId ? [cardId] : undefined,
      providerIds: providerId ? [providerId] : undefined,
      ...domain,
    };
    setLoading(true);
    try {
      const [pageResult, chartResult] = await Promise.all([
        usageService.logs({
          ...filters,
          limit: USAGE_PAGE_SIZE,
          offset: (nextPage - 1) * USAGE_PAGE_SIZE,
        }),
        reloadChart
          ? usageService.logs({ ...filters, limit: 1000 })
          : Promise.resolve(null),
      ]);
      setLogs(pageResult.items);
      setTotal(pageResult.total);
      if (chartResult) setChartLogs(chartResult.items);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRangeChange = (nextRange: UsageRangeSelection) => {
    setRange(nextRange);
    setPage(1);
    setSelectedLog(null);
    void loadUsage(nextRange, 1, true);
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    setSelectedLog(null);
    void loadUsage(range, nextPage, false);
  };

  const pageCount = Math.max(1, Math.ceil(total / USAGE_PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);

  return (
    <div className="content-max mx-auto pb-20">
      <UsageRangeSelector value={range} onChange={handleRangeChange} />

      <div className="mt-5 space-y-10">
        <div className="flex justify-between">
          <div className="flex items-center gap-2">
            <Label>Usage</Label>
            {loading && <Spinner size={14} />}
          </div>
          <UsageMetricToggle value={metric} onChange={setMetric} />
        </div>
        <UsageChart logs={chartLogs} metric={metric} range={range} />
      </div>

      <div className="mt-20 space-y-3">
        <Label>Logs</Label>

        {logs.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">No usage in this range.</p>
        ) : (
          <UsageLogs
            logs={logs}
            onOpen={(log) => setSelectedLog(log)}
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
              disabled={currentPage === 1 || loading}
              onClick={() => handlePageChange(currentPage - 1)}
            >
              Previous
            </Button>
            <Button
              size="xs"
              variant="ghost"
              disabled={currentPage === pageCount || loading}
              onClick={() => handlePageChange(currentPage + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </div>

      <UsageLogSheet
        log={selectedLog}
        model={selectedModel}
        onClose={() => setSelectedLog(null)}
      />
    </div>
  );
}
