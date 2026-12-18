export const dynamic = "force-dynamic";

import ScreenShell from "@/components/layout/screen-shell";
import ScreenRibbon from "@/components/tabs/screen-ribbon";
import type { ScreenTab } from "@/components/tabs/screen-tabs";

export default async function PoolLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ poolId: string }>;
}) {
  const { poolId: activePoolId } = await params;

  const tabs: ScreenTab[] = [
    { label: "Overview", href: `/pool/${activePoolId}` },
    { label: "Usage", href: `/pool/${activePoolId}/usage` },
    { label: "Settings", href: `/pool/${activePoolId}/settings` },
  ];

  return (
    <ScreenShell
      ribbon={<ScreenRibbon entityKind="pool" activeEntityId={activePoolId} />}
      tabs={tabs}
    >
      {children}
    </ScreenShell>
  );
}
