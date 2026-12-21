import ScreenShell from "@/components/layout/screen-shell";
import ScreenRibbon from "@/components/tabs/screen-ribbon";
import type { ScreenTab } from "@/components/tabs/screen-tabs";

const WORKSPACE_TABS: ScreenTab[] = [
  { label: "Overview", href: "/dashboard" },
  { label: "Providers", href: "/dashboard/providers" },
  { label: "Usage", href: "/dashboard/usage" },
  { label: "Settings", href: "/dashboard/settings" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ScreenShell
      ribbon={<ScreenRibbon entityKind="workspace" />}
      tabs={WORKSPACE_TABS}
    >
      {children}
    </ScreenShell>
  );
}
