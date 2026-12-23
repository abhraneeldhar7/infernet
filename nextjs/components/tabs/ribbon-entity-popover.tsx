import { cache } from "react";
import { notFound } from "next/navigation";

import RibbonEntityPopoverInteractive from "@/components/tabs/ribbon-entity-popover-interactive";
import { workspaceService } from "@/lib/services/workspace";
import { userService } from "@/lib/services/user";
import { cardService } from "@/lib/services/card";
import { providerService } from "@/lib/services/provider";

export type RibbonEntity = {
  id: string;
  name: string;
  logoUrl?: string | null;
};

export type EntityKind = "workspace" | "card" | "pool";

const getActiveWorkspace = cache(() => workspaceService.active());
const getMe = cache(() => userService.me());
const getActiveCard = cache((cardId: string) => cardService.get(cardId));
const getAvailableCards = cache((workspaceId: string) => cardService.list(workspaceId));
const getActivePool = cache((poolId: string) => providerService.get(poolId));
const getAvailablePools = cache((workspaceId: string) => providerService.list(workspaceId));

type RibbonEntityPopoverProps = {
  activeEntityId?: string;
  entityKind: EntityKind;
};

export default async function RibbonEntityPopover({
  activeEntityId,
  entityKind,
}: RibbonEntityPopoverProps) {
  const [
    { active: activeWorkspace, workspaces: availableWorkspaces },
    { user },
  ] = await Promise.all([getActiveWorkspace(), getMe()]);

  let activeEntity: RibbonEntity | null = null;
  let entities: RibbonEntity[] = [];

  if (entityKind === "workspace") {
    activeEntity = activeWorkspace
      ? {
          id: activeWorkspace.workspace_id,
          name: activeWorkspace.name,
          logoUrl: activeWorkspace.logo_url,
        }
      : null;
    entities = availableWorkspaces.map((w) => ({
      id: w.workspace_id,
      name: w.name,
      logoUrl: w.logo_url,
    }));
  } else if (entityKind === "card" && activeEntityId) {
    try {
      const activeCard = await getActiveCard(activeEntityId);
      const availableCards = await getAvailableCards(activeCard.workspace_id);
      activeEntity = { id: activeCard.card_id, name: activeCard.name };
      entities = availableCards.map((c) => ({ id: c.card_id, name: c.name }));
    } catch {
      notFound();
    }
  } else if (entityKind === "pool" && activeEntityId) {
    try {
      const activePool = await getActivePool(activeEntityId);
      const availablePools = await getAvailablePools(activePool.workspace_id);
      activeEntity = { id: activePool.provider_id, name: activePool.name };
      entities = availablePools.map((p) => ({ id: p.provider_id, name: p.name }));
    } catch {
      notFound();
    }
  }

  return (
    <RibbonEntityPopoverInteractive
      activeEntity={activeEntity}
      entities={entities}
      entityKind={entityKind}
      activeWorkspace={activeWorkspace}
      availableWorkspaces={availableWorkspaces}
      user={user}
    />
  );
}
