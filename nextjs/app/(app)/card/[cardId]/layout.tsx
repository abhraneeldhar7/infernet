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
  const { cardId: activeCardId } = await params;

  const tabs: ScreenTab[] = [
    { label: "Info", href: `/card/${activeCardId}` },
    { label: "Usage", href: `/card/${activeCardId}/usage` },
    { label: "Settings", href: `/card/${activeCardId}/settings` },
  ];

  return (
    <ScreenShell
      ribbon={<ScreenRibbon entityKind="card" activeEntityId={activeCardId} />}
      tabs={tabs}
    >
      {children}
    </ScreenShell>
  );
}
