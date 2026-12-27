"use client";

import { useRef, useState } from "react";
import { useParams } from "next/navigation";

import { useWorkspaceProvider } from "@/components/providers/workspace-provider";
import UsageRangeSelector from "@/components/shared/usage-range-selector";
import {
  usageService,
  USAGE_PAGE_SIZE,
  type UsageLogDetails,
} from "@/lib/services/usage";
import {
  DEFAULT_USAGE_RANGE,
  usageRangeDates,
  type UsageRangeSelection,
} from "@/lib/usage/range";
import UsageChartView from "./usage-chart-view";
import UsageLogsView from "./usage-logs-view";

type UsageViewProps = {
  initialRange?: UsageRangeSelection;
  initialLogs: UsageLogDetails[];
  initialTotal: number;
};

export default function UsageView({
  initialRange = DEFAULT_USAGE_RANGE,
  initialLogs,
  initialTotal,
}: UsageViewProps) {
  const { activeWorkspace } = useWorkspaceProvider();
  const params = useParams();
  const workspaceId = activeWorkspace?.workspace_id;
  const cardId = typeof params?.cardId === "string" ? params.cardId : undefined;
  const providerId = typeof params?.providerId === "string" ? params.providerId : undefined;

  const [range, setRange] = useState<UsageRangeSelection>(initialRange);
  const [logs, setLogs] = useState(initialLogs);
  const [visibleCount, setVisibleCount] = useState(USAGE_PAGE_SIZE);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedLog, setSelectedLog] = useState<UsageLogDetails | null>(null);
  const requestId = useRef(0);

  const handleRangeChange = (nextRange: UsageRangeSelection) => {
    const id = ++requestId.current;
    setRange(nextRange);
    setSelectedLog(null);
    setLoadingMore(false);
    if (!workspaceId) return;

    const timeRange = usageRangeDates(nextRange);
    setLoading(true);
    void usageService
      .logs({
        workspaceId,
        cardIds: cardId ? [cardId] : undefined,
        providerIds: providerId ? [providerId] : undefined,
        ...timeRange,
        limit: 1000,
      })
      .then((result) => {
        if (requestId.current !== id) return;
        setLogs(result.items);
        setVisibleCount(USAGE_PAGE_SIZE);
        setTotal(result.total);
      })
      .catch((err) => {
        if (requestId.current !== id) return;
        console.error(err);
        setLogs([]);
        setVisibleCount(USAGE_PAGE_SIZE);
        setTotal(0);
      })
      .finally(() => {
        if (requestId.current !== id) return;
        setLoading(false);
      });
  };

  const handleLoadMore = () => {
    if (visibleCount < logs.length) {
      setVisibleCount(Math.min(logs.length, visibleCount + USAGE_PAGE_SIZE));
      return;
    }
    if (!workspaceId || loadingMore) return;
    const id = requestId.current;
    setLoadingMore(true);
    const timeRange = usageRangeDates(range);
    void usageService
      .logs({
        workspaceId,
        cardIds: cardId ? [cardId] : undefined,
        providerIds: providerId ? [providerId] : undefined,
        ...timeRange,
        limit: USAGE_PAGE_SIZE,
        offset: logs.length,
      })
      .then((result) => {
        if (requestId.current !== id) return;
        setLogs((prev) => [...prev, ...result.items]);
        setVisibleCount((prev) => prev + result.items.length);
        setTotal(result.total);
      })
      .catch((err) => {
        if (requestId.current !== id) return;
        console.error(err);
      })
      .finally(() => {
        if (requestId.current !== id) return;
        setLoadingMore(false);
      });
  };

  const visibleLogs = logs.slice(0, visibleCount);
  const hasMore = visibleCount < logs.length || logs.length < total;

  return (
    <div className="content-max mx-auto pb-20 flex flex-col gap-10">
      <div>
        <UsageRangeSelector value={range} onChange={handleRangeChange} />
        <UsageChartView logs={logs} range={range} loading={loading} />
      </div>

      <UsageLogsView
        logs={visibleLogs}
        hasMore={hasMore}
        loading={loading}
        loadingMore={loadingMore}
        onLoadMore={handleLoadMore}
        selectedLog={selectedLog}
        onOpen={setSelectedLog}
        onClose={() => setSelectedLog(null)}
      />
    </div>
  );
}
