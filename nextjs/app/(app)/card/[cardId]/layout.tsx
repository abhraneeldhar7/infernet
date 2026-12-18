import { Suspense } from "react";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

import ScreenShell from "@/components/layout/screen-shell";
import CardRibbon from "@/components/tabs/card-ribbon";
import type { ScreenTab } from "@/components/tabs/screen-tabs";
import { cardService } from "@/lib/services/card";

export default async function CardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ cardId: string }>;
}) {
  const { cardId } = await params;

  try {
    await cardService.get(cardId);
  } catch {
    notFound();
  }

  const tabs: ScreenTab[] = [
    { label: "Info", href: `/card/${cardId}` },
    { label: "Usage", href: `/card/${cardId}/usage` },
    { label: "Settings", href: `/card/${cardId}/settings` },
  ];

  return (
    <ScreenShell
      ribbon={
        <Suspense>
          <CardRibbon cardId={cardId} />
        </Suspense>
      }
      tabs={tabs}
    >
      {children}
    </ScreenShell>
  );
}
