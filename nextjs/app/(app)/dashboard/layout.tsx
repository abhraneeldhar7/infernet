import ScreenShell from "@/components/layout/screen-shell";
import WorkspaceRibbon from "@/components/tabs/workspace-ribbon";
import type { ScreenTab } from "@/hooks/use-active-tab";

const WORKSPACE_TABS: ScreenTab[] = [
    { label: "Overview", href: "/dashboard" },
    { label: "Pools", href: "/dashboard/pools" },
    { label: "Usage", href: "/dashboard/usage" },
    { label: "Logs", href: "/dashboard/logs" },
    { label: "Settings", href: "/dashboard/settings" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return (
        <ScreenShell ribbon={<WorkspaceRibbon />} tabs={WORKSPACE_TABS}>
            {children}
        </ScreenShell>
    );
}
