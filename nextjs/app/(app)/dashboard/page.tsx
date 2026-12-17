"use client"

import { useCallback, useEffect, useRef, useState } from "react";
import { format, startOfMonth, subDays } from "date-fns";

import AccessCard from "@/components/access-card/access-card";
import StatCard from "@/components/shared/stat-card";
import { UsageChart } from "@/components/shared/usage-chart";
import UsageMetricToggle, { type UsageMetric } from "@/components/shared/usage-metric-toggle";
import UsageRangeSelector, { DEFAULT_USAGE_RANGE } from "@/components/shared/usage-range-selector";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useWorkspaces } from "@/components/providers/workspace-provider";
import type { UsageLog } from "@/lib/schema";
import { usageService, type UsageRangeSelection } from "@/lib/services/usage";
import { formatNumber } from "@/lib/utils";

function formatUsd(value: number): string {
    return value.toLocaleString("en-US", {
        maximumFractionDigits: 1,
    });
}

function usageDates(selection: UsageRangeSelection, now: Date): { from: string; to: string } {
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

function usageRequestKey(selection: UsageRangeSelection): string {
    if (selection.kind === "custom") {
        return `custom:${selection.from.getTime()}:${selection.to.getTime()}`;
    }
    return `preset:${selection.range}`;
}

export default function Dashboard() {
    const {
        activeWorkspace,
        workspaceId,
        loading,
        cards: resolvedCards,
        providers,
        getWorkspaceCards,
        getWorkspaceProviders,
    } = useWorkspaces();
    const [usageLogs, setUsageLogs] = useState<UsageLog[]>([]);
    const [range, setRange] = useState<UsageRangeSelection>(DEFAULT_USAGE_RANGE);
    const [metric, setMetric] = useState<UsageMetric>("tokens");
    const [usageLoading, setUsageLoading] = useState(false);
    const usageRequestRef = useRef<{ key: string; seq: number } | null>(null);
    const usageSeqRef = useRef(0);

    const loadUsage = useCallback(async (selection: UsageRangeSelection) => {
        if (!workspaceId || loading) return;
        const key = `${workspaceId}:${usageRequestKey(selection)}`;
        if (usageRequestRef.current?.key === key) return;
        const seq = ++usageSeqRef.current;
        usageRequestRef.current = { key, seq };
        setUsageLoading(true);
        try {
            const logs = await usageService.logs({
                workspaceId,
                ...usageDates(selection, new Date()),
            });
            if (usageSeqRef.current !== seq) return;
            if (selection.kind === "preset" && selection.range === "1h") {
                const fetchedAt = Date.now();
                const cutoff = fetchedAt - 60 * 60 * 1000;
                setUsageLogs(
                    logs.filter((log) => {
                        const createdAt = new Date(log.created_at).getTime();
                        return createdAt >= cutoff && createdAt <= fetchedAt;
                    }),
                );
            } else {
                setUsageLogs(logs);
            }
        } catch {
            // keep the current usage data
        } finally {
            if (usageSeqRef.current === seq) {
                usageRequestRef.current = null;
                setUsageLoading(false);
            }
        }
    }, [workspaceId, loading]);

    useEffect(() => {
        if (!workspaceId || loading) return;
        void getWorkspaceCards();
        void getWorkspaceProviders();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- getters are stable for a workspace; rerun on ids/loading
    }, [workspaceId, loading]);

    useEffect(() => {
        if (!workspaceId || loading) return;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- usage loading starts from effect
        void loadUsage(range);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- rerun on workspace/range change
    }, [workspaceId, loading, range]);

    const handleRangeChange = (next: UsageRangeSelection) => {
        setRange(next);
    };

    const totalTokens = usageLogs.reduce((total, log) => total + log.total_tokens, 0);
    const totalCost = usageLogs.reduce((total, log) => total + log.cost_usd, 0);

    return (<div className="content-max mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard value={formatNumber(totalTokens)} label="tokens used" loading={usageLoading} />
            <StatCard value={formatUsd(totalCost)} label="USD" loading={usageLoading} />
            <StatCard
                value={usageLogs.length.toLocaleString("en-US")}
                label="Requests"
                loading={usageLoading}
            />
            <StatCard value={providers.length.toLocaleString("en-US")} label="Providers" />
        </div>

        <div className="mt-3 h-15">
            <UsageRangeSelector value={range} onChange={handleRangeChange} />
        </div>

        <div className="mt-10 space-y-10">
            <div className="flex justify-between">
                <Label>Usage</Label>
                <UsageMetricToggle value={metric} onChange={setMetric} />
            </div>
            <UsageChart logs={usageLogs} metric={metric} range={range} />
        </div>

        <div className="mt-20 space-y-3 md:space-y-5">
            <div className="flex gap-5 items-start justify-between"><Label>Cards</Label>
                <Button>Create Card</Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {activeWorkspace && resolvedCards.map((card, index) => (
                    <AccessCard
                        key={card.card_id}
                        card={card}
                        usage={card.usage}
                        className={index === 0 ? "flex-1" : undefined}
                    />
                ))}
            </div>
        </div>
    </div>
    )
}
