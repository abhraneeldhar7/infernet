"use client";

import { useEffect, useState } from "react";
import { cardService } from "@/lib/services/card";
import { useUserProvider } from "@/components/providers/user-provider";
import { useWorkspaceProvider } from "@/components/providers/workspace-provider";
import ScreenRibbon, { type RibbonEntity } from "./screen-ribbon";

export default function CardRibbon({ cardId }: { cardId: string }) {
  const { user } = useUserProvider();
  const { activeWorkspace } = useWorkspaceProvider();
  const [cards, setCards] = useState<any[]>([]);

  useEffect(() => {
    let cancelled = false;

    if (!activeWorkspace) return;

    void (async () => {
      try {
        const list = await cardService.list(activeWorkspace.workspace_id);
        if (!cancelled) {
          setCards(list);
        }
      } catch {
        // ignore
      }
    })();

    return () => { cancelled = true; };
  }, [activeWorkspace]);

  const activeCard = cards.find((card) => card.card_id === cardId) ?? null;
  const activeEntity: RibbonEntity | null = activeCard
    ? { id: activeCard.card_id, name: activeCard.name }
    : null;
  const entities: RibbonEntity[] = cards.map((card) => ({
    id: card.card_id,
    name: card.name,
  }));

  return (
    <ScreenRibbon
      activeEntity={activeEntity}
      entities={entities}
      user={user}
      entityKind="card"
    />
  );
}
