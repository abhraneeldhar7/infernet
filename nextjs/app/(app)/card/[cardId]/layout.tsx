import { Suspense } from "react";

import ScreenShell from "@/components/layout/screen-shell";
import CardRibbon from "@/components/tabs/card-ribbon";
import RibbonFallback from "@/components/tabs/ribbon-fallback";
import type { ScreenTab } from "@/components/tabs/screen-tabs";

export const instant = false;

export default async function CardLayout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ cardId: string }>;
}) {
    const { cardId } = await params;
    const tabs: ScreenTab[] = [
        { label: "Info", href: `/card/${cardId}` },
        { label: "Usage", href: `/card/${cardId}/usage` },
        { label: "Settings", href: `/card/${cardId}/settings` },
    ];

    return (
        <ScreenShell
            ribbon={
                <Suspense fallback={<RibbonFallback />}>
                    <CardRibbon cardId={cardId} />
                </Suspense>
            }
            tabs={tabs}
        >
            {children}
        </ScreenShell>
    );
}
