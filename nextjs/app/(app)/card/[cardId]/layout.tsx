export const dynamic = "force-dynamic";

import ScreenShell from "@/components/layout/screen-shell";
import ScreenRibbon from "@/components/tabs/screen-ribbon";
import type { ScreenTab } from "@/components/tabs/screen-tabs";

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
      ribbon={<ScreenRibbon entityKind="card" activeEntityId={cardId} />}
      tabs={tabs}
    >
      {children}
    </ScreenShell>
  );
}
