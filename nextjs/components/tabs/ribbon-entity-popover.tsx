"use client";

import { useWorkspaceProvider } from "@/components/providers/workspace-provider";
import RibbonEntityPopoverInteractive from "@/components/tabs/ribbon-entity-popover-interactive";

export type RibbonEntity = {
  id: string;
  name: string;
  logoUrl?: string | null;
};

export type EntityKind = "workspace" | "card" | "pool";

type RibbonEntityPopoverProps = {
  activeEntityId?: string;
  entityKind: EntityKind;
  entities?: RibbonEntity[];
  activeEntity?: RibbonEntity | null;
};

export default function RibbonEntityPopover({
  activeEntityId,
  entityKind,
  entities: entitiesProp,
  activeEntity: activeEntityProp,
}: RibbonEntityPopoverProps) {
  const { activeWorkspace, availableWorkspaces } = useWorkspaceProvider();

  if (entityKind !== "workspace") {
    return (
      <RibbonEntityPopoverInteractive
        activeEntity={activeEntityProp ?? null}
        entities={entitiesProp ?? []}
        entityKind={entityKind}
      />
    );
  }

  const activeEntity: RibbonEntity | null = activeWorkspace
    ? {
        id: activeWorkspace.workspace_id,
        name: activeWorkspace.name,
        logoUrl: activeWorkspace.logo_url,
      }
    : null;
  const entities: RibbonEntity[] = availableWorkspaces.map((workspace) => ({
    id: workspace.workspace_id,
    name: workspace.name,
    logoUrl: workspace.logo_url,
  }));

  return (
    <RibbonEntityPopoverInteractive
      activeEntity={activeEntity}
      entities={entities}
      entityKind="workspace"
    />
  );
}
