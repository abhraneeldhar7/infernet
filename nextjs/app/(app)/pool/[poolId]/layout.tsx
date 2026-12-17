import ScreenShell from "@/components/layout/screen-shell";
import PoolRibbon from "@/components/tabs/pool-ribbon";
import type { ScreenTab } from "@/hooks/use-active-tab";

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
        <ScreenShell ribbon={<PoolRibbon poolId={poolId} />} tabs={tabs}>
            {children}
        </ScreenShell>
    );
}
