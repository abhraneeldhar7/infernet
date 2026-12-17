import { Suspense } from "react";

import ScreenShell from "@/components/layout/screen-shell";
import RibbonFallback from "@/components/tabs/ribbon-fallback";
import WorkspaceRibbon from "@/components/tabs/workspace-ribbon";
import type { ScreenTab } from "@/components/tabs/screen-tabs";

const WORKSPACE_TABS: ScreenTab[] = [
    { label: "Overview", href: "/dashboard" },
    { label: "Pools", href: "/dashboard/pools" },
    { label: "Usage", href: "/dashboard/usage" },
    { label: "Logs", href: "/dashboard/logs" },
    { label: "Settings", href: "/dashboard/settings" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return (
        <ScreenShell
            ribbon={
                <Suspense fallback={<RibbonFallback />}>
                    <WorkspaceRibbon />
                </Suspense>
            }
            tabs={WORKSPACE_TABS}
        >
            {children}
        </ScreenShell>
    );
}
