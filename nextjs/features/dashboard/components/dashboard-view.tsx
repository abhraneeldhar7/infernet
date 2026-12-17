"use client";

import { useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";

import AccessCard from "@/components/access-card/access-card";
import StatCard from "@/components/shared/stat-card";
import { UsageChart } from "@/components/shared/usage-chart";
import UsageMetricToggle from "@/components/shared/usage-metric-toggle";
import UsageRangeSelector from "@/components/shared/usage-range-selector";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { UsageMetric, UsageRangeSelection } from "@/lib/api/types";
import type { UsageLog } from "@/lib/schema";
import { formatNumber } from "@/lib/utils";
import type { UsageSummary } from "@/features/usage/aggregation";
import type { DashboardCard } from "@/features/usage/queries";
import { rangeToQuery } from "@/features/usage/range";

type DashboardViewProps = {
    cards: DashboardCard[];
    providersCount: number;
    logs: UsageLog[];
    summary: UsageSummary;
    range: UsageRangeSelection;
    metric: UsageMetric;
    loading?: boolean;
};

function formatUsd(value: number): string {
    return value.toLocaleString("en-US", {
        maximumFractionDigits: 1,
    });
}

export default function DashboardView({
    cards,
    providersCount,
    logs,
    summary,
    range,
    metric,
    loading = false,
}: DashboardViewProps) {
    const router = useRouter();
    const pathname = usePathname();
    const [pending, startTransition] = useTransition();

    const navigate = (nextRange: UsageRangeSelection, nextMetric: UsageMetric) => {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(rangeToQuery(nextRange))) {
            params.set(key, value);
        }
        if (nextMetric !== "tokens") {
            params.set("metric", nextMetric);
        }
        const query = params.toString();
        startTransition(() => {
            router.push(query ? `${pathname}?${query}` : pathname);
        });
    };

    const handleRangeChange = (next: UsageRangeSelection) => {
        navigate(next, metric);
    };

    const handleMetricChange = (next: UsageMetric) => {
        navigate(range, next);
    };

    const usageLoading = loading || pending;

    return (<div className="content-max mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard value={formatNumber(summary.totalTokens)} label="tokens used" loading={usageLoading} />
            <StatCard value={formatUsd(summary.totalCost)} label="USD" loading={usageLoading} />
            <StatCard
                value={summary.requestCount.toLocaleString("en-US")}
                label="Requests"
                loading={usageLoading}
            />
            <StatCard value={providersCount.toLocaleString("en-US")} label="Providers" />
        </div>

        <div className="mt-3 h-15">
            <UsageRangeSelector value={range} onChange={handleRangeChange} />
        </div>

        <div className="mt-10 space-y-10">
            <div className="flex justify-between">
                <Label>Usage</Label>
                <UsageMetricToggle value={metric} onChange={handleMetricChange} />
            </div>
            <UsageChart logs={logs} metric={metric} range={range} />
        </div>

        <div className="mt-20 space-y-3 md:space-y-5">
            <div className="flex gap-5 items-start justify-between"><Label>Cards</Label>
                <Button>Create Card</Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {cards.map((card, index) => (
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
