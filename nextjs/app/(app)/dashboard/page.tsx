import { Suspense } from "react";

import DashboardView from "@/features/dashboard/components/dashboard-view";
import { getDashboardData, type DashboardSearchParams } from "@/features/usage/queries";
import { DEFAULT_USAGE_RANGE } from "@/features/usage/range";

async function DashboardContent({
    searchParams,
}: {
    searchParams: Promise<DashboardSearchParams>;
}) {
    const params = await searchParams;
    const data = await getDashboardData(params);

    return (
        <DashboardView
            cards={data.cards}
            providersCount={data.providersCount}
            logs={data.logs}
            summary={data.summary}
            range={data.range}
            metric={data.metric}
        />
    );
}

function DashboardFallback() {
    return (
        <DashboardView
            cards={[]}
            providersCount={0}
            logs={[]}
            summary={{ totalTokens: 0, totalCost: 0, requestCount: 0 }}
            range={DEFAULT_USAGE_RANGE}
            metric="tokens"
            loading
        />
    );
}

export default function Dashboard({
    searchParams,
}: {
    searchParams: Promise<DashboardSearchParams>;
}) {
    return (
        <Suspense fallback={<DashboardFallback />}>
            <DashboardContent searchParams={searchParams} />
        </Suspense>
    );
}
