import { notFound } from "next/navigation";

import ScreenShell from "@/components/layout/screen-shell";
import RibbonEntityPopover from "@/components/layout/ribbon-entity-popover";
import ScreenRibbon from "@/components/layout/screen-ribbon";
import type { ScreenTab } from "@/components/layout/screen-tabs";
import { bootstrapService } from "@/lib/services/bootstrap";
import { cardService } from "@/lib/services/card";

export default async function CardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ cardId: string }>;
}) {
  const { cardId: activeCardId } = await params;

  const tabs: ScreenTab[] = [
    { label: "Overview", href: `/card/${activeCardId}` },
    { label: "Usage", href: `/card/${activeCardId}/usage` },
    { label: "Settings", href: `/card/${activeCardId}/settings` },
  ];

  return (
    <ScreenShell
      ribbon={
        <ScreenRibbon
          entityKind="card"
          entitySelector={<CardEntitySelector activeCardId={activeCardId} />}
        />
      }
      tabs={tabs}
    >
      {children}
    </ScreenShell>
  );
}

async function CardEntitySelector({ activeCardId }: { activeCardId: string }) {
  const { active_workspace } = await bootstrapService.get();
  const cards = active_workspace
    ? await cardService.list(active_workspace.workspace_id)
    : [];
  let activeCard = cards.find((card) => card.card_id === activeCardId);
  if (!activeCard) {
    activeCard = await cardService.get(activeCardId).catch(() => undefined);
  }
  if (!activeCard) {
    notFound();
  }

  const entities = (
    cards.some((card) => card.card_id === activeCardId)
      ? cards
      : [activeCard, ...cards]
  ).map((card) => ({ id: card.card_id, name: card.name }));

  return (
    <RibbonEntityPopover
      entityKind="card"
      activeEntityId={activeCardId}
      entities={entities}
      activeEntity={{ id: activeCard.card_id, name: activeCard.name }}
    />
  );
}
