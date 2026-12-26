"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, CreditCardIcon, PlusIcon } from "lucide-react";

import { useWorkspaceProvider } from "@/components/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ProviderLogo } from "@/components/ui/provider-logo";
import { WorkspaceLogo } from "@/components/ui/workspace-logo";
import { cn } from "cn";
import { EntitySelectorSkeleton } from "./screen-ribbon";

export type RibbonEntity = {
  id: string;
  name: string;
  logoUrl?: string | null;
  providerKey?: string;
};

export type EntityKind = "workspace" | "card" | "provider";

type RibbonEntityPopoverProps = {
  activeEntityId?: string;
  entityKind: EntityKind;
  entities?: RibbonEntity[];
  activeEntity?: RibbonEntity | null;
};

function EntityIcon({
  entity,
  entityKind,
}: {
  entity: RibbonEntity | null;
  entityKind: EntityKind;
}) {
  if (entityKind === "workspace") {
    if (!entity) return null;
    return (
      <WorkspaceLogo
        workspaceId={entity.id}
        logoUrl={entity.logoUrl ?? null}
      />
    );
  }

  if (entityKind === "card") {
    return (
      <div className="h-8 w-8 shrink-0 rounded-xs bg-muted flex items-center justify-center">
        <CreditCardIcon size={16} />
      </div>
    );
  }

  return (
    <div className="h-8 w-8 shrink-0 rounded-xs bg-muted flex items-center justify-center">
      {entity?.providerKey && (
        <ProviderLogo providerKey={entity.providerKey} size="sm" className="size-4" />
      )}
    </div>
  );
}

function CreateWorkspaceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create workspace</DialogTitle>
          <DialogDescription>A workspace is where you can add your providers and cards.</DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}

function CreateCardDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Card</DialogTitle>
          <DialogDescription>You make one access card per app then monitor and control their inference.</DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}

function CreateProviderDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect Provider</DialogTitle>
          <DialogDescription>Add your inference providers which will power your apps.</DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}

export default function RibbonEntityPopover({
  entityKind,
  entities: entitiesProp,
  activeEntity: activeEntityProp,
}: RibbonEntityPopoverProps) {
  const router = useRouter();
  const { activeWorkspace, availableWorkspaces, setActiveWorkspace } = useWorkspaceProvider();
  const [open, setOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  if (!activeWorkspace) {
    return <EntitySelectorSkeleton />;
  }

  const activeEntity: RibbonEntity | null = entityKind === "workspace"
    ? {
        id: activeWorkspace!.workspace_id,
        name: activeWorkspace!.name,
        logoUrl: activeWorkspace!.logo_url,
      }
    : activeEntityProp ?? null;

  const entities: RibbonEntity[] = entityKind === "workspace"
    ? availableWorkspaces.map((workspace) => ({
        id: workspace.workspace_id,
        name: workspace.name,
        logoUrl: workspace.logo_url,
      }))
    : entitiesProp ?? [];

  const selectEntity = (entity: RibbonEntity) => {
    setOpen(false);
    if (entityKind === "workspace") {
      void setActiveWorkspace(entity.id);
      return;
    }
    router.push(`/${entityKind}/${entity.id}`);
  };

  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger>
          <div className="flex items-center gap-2 leading-none transition-all rounded-sm hover:bg-muted p-1 pr-2.5">
            <EntityIcon entity={activeEntity} entityKind={entityKind} />
            <p className="text-sm truncate max-w-[140px] md:max-w-[250px] w-full leading-none">
              {activeEntity?.name ?? ""}
            </p>
            <ChevronDown size={16} />
          </div>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-fit md:max-w-70 p-0.5">
          {entities.map((entity) => (
            <DropdownMenuItem
              key={entity.id}
              onClick={() => selectEntity(entity)}
              className={cn(
                "flex items-center gap-2 leading-none transition-all rounded-sm p-1 pr-2.5 cursor-pointer text-sm focus:bg-input/50 focus:text-foreground",
                entity.id === activeEntity?.id && "bg-input/80",
              )}
            >
              <EntityIcon entity={entity} entityKind={entityKind} />
              <p className="text-sm truncate w-full">{entity.name}</p>
            </DropdownMenuItem>
          ))}
          <Button
            variant="ghost"
            className="rounded-sm justify-start"
            onClick={() => {
              setOpen(false);
              setCreateOpen(true);
            }}
          >
            <PlusIcon />
            {entityKind === "workspace" ? "Create workspace" : entityKind === "card" ? "Create card" : "Create provider"}
          </Button>
        </DropdownMenuContent>
      </DropdownMenu>

      {entityKind == "workspace" &&
        <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />}
      {entityKind == "card" &&
        <CreateCardDialog open={createOpen} onOpenChange={setCreateOpen} />
      }
      {entityKind == "provider" &&
        <CreateProviderDialog open={createOpen} onOpenChange={setCreateOpen} />
      }
    </>
  );
}
