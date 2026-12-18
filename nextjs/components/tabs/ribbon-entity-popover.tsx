import { cache } from "react";
import { notFound } from "next/navigation";

import RibbonEntityPopoverInteractive from "@/components/tabs/ribbon-entity-popover-interactive";
import { workspaceService } from "@/lib/services/workspace";
import { cardService } from "@/lib/services/card";
import { providerService } from "@/lib/services/provider";

export type RibbonEntity = {
  id: string;
  name: string;
};

export type EntityKind = "workspace" | "card" | "pool";

const getActiveWorkspace = cache(() => workspaceService.active());
const getCard = cache((cardId: string) => cardService.get(cardId));
const getCards = cache((workspaceId: string) => cardService.list(workspaceId));
const getProvider = cache((poolId: string) => providerService.get(poolId));
const getProviders = cache((workspaceId: string) => providerService.list(workspaceId));

type RibbonEntityPopoverProps = {
  activeEntityId?: string;
  entityKind: EntityKind;
};

export default async function RibbonEntityPopover({
  activeEntityId,
  entityKind,
}: RibbonEntityPopoverProps) {
  let activeEntity: RibbonEntity | null = null;
  let entities: RibbonEntity[] = [];

  if (entityKind === "workspace") {
    const { active, workspaces } = await getActiveWorkspace();
    activeEntity = active ? { id: active.workspace_id, name: active.name } : null;
    entities = workspaces.map((w) => ({ id: w.workspace_id, name: w.name }));
  } else if (entityKind === "card" && activeEntityId) {
    try {
      const card = await getCard(activeEntityId);
      const cards = await getCards(card.workspace_id);
      activeEntity = { id: card.card_id, name: card.name };
      entities = cards.map((c) => ({ id: c.card_id, name: c.name }));
    } catch {
      notFound();
    }
  } else if (entityKind === "pool" && activeEntityId) {
    try {
      const pool = await getProvider(activeEntityId);
      const pools = await getProviders(pool.workspace_id);
      activeEntity = { id: pool.provider_id, name: pool.name };
      entities = pools.map((p) => ({ id: p.provider_id, name: p.name }));
    } catch {
      notFound();
    }
  }

  return (
    <RibbonEntityPopoverInteractive
      activeEntity={activeEntity}
      entities={entities}
      entityKind={entityKind}
    />
  );
}
