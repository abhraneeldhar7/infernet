import { Suspense } from "react";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

import ScreenShell from "@/components/layout/screen-shell";
import PoolRibbon from "@/components/tabs/pool-ribbon";
import type { ScreenTab } from "@/components/tabs/screen-tabs";
import { providerService } from "@/lib/services/provider";

export default async function PoolLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ poolId: string }>;
}) {
  const { poolId } = await params;

  try {
    await providerService.get(poolId);
  } catch {
    notFound();
  }

  const tabs: ScreenTab[] = [
    { label: "Overview", href: `/pool/${poolId}` },
    { label: "Usage", href: `/pool/${poolId}/usage` },
    { label: "Settings", href: `/pool/${poolId}/settings` },
  ];

  return (
    <ScreenShell
      ribbon={
        <Suspense>
          <PoolRibbon poolId={poolId} />
        </Suspense>
      }
      tabs={tabs}
    >
      {children}
    </ScreenShell>
  );
}
