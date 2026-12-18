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
  const { poolId } = await params;

  const tabs: ScreenTab[] = [
    { label: "Overview", href: `/pool/${poolId}` },
    { label: "Usage", href: `/pool/${poolId}/usage` },
    { label: "Settings", href: `/pool/${poolId}/settings` },
  ];

  return (
    <ScreenShell
      ribbon={<ScreenRibbon entityKind="pool" activeEntityId={poolId} />}
      tabs={tabs}
    >
      {children}
    </ScreenShell>
  );
}
