import { Suspense } from "react";

import ScreenShell from "@/components/layout/screen-shell";
import WorkspaceRibbon from "@/components/tabs/workspace-ribbon";
import type { ScreenTab } from "@/components/tabs/screen-tabs";

const WORKSPACE_TABS: ScreenTab[] = [
  { label: "Overview", href: "/dashboard" },
  { label: "Pools", href: "/dashboard/pools" },
  { label: "Usage", href: "/dashboard/usage" },
  { label: "Settings", href: "/dashboard/settings" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ScreenShell
      ribbon={
        <Suspense>
          <WorkspaceRibbon />
        </Suspense>
      }
      tabs={WORKSPACE_TABS}
    >
      {children}
    </ScreenShell>
  );
}
