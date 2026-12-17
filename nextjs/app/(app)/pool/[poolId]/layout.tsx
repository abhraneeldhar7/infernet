import { Suspense } from "react";

import ScreenShell from "@/components/layout/screen-shell";
import PoolRibbon from "@/components/tabs/pool-ribbon";
import RibbonFallback from "@/components/tabs/ribbon-fallback";
import type { ScreenTab } from "@/components/tabs/screen-tabs";

export const instant = false;

export default async function PoolLayout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ poolId: string }>;
}) {
    const { poolId } = await params;
    const tabs: ScreenTab[] = [
        { label: "Overview", href: `/pool/${poolId}` },
        { label: "Usage", href: `/pool/${poolId}/usage` },
        { label: "Settings", href: `/pool/${poolId}/settings` },
    ];

    return (
        <ScreenShell
            ribbon={
                <Suspense fallback={<RibbonFallback />}>
                    <PoolRibbon poolId={poolId} />
                </Suspense>
            }
            tabs={tabs}
        >
            {children}
        </ScreenShell>
    );
}
