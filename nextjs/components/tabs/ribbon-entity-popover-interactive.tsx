"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ChevronDown, PlusIcon } from "lucide-react";
import { useWorkspaceProvider } from "@/components/providers/workspace-provider";
import { useUserProvider } from "@/components/providers/user-provider";
import type { User, Workspace } from "@/lib/schema";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "cn";
import type { RibbonEntity, EntityKind } from "@/components/tabs/ribbon-entity-popover";

function initials(name: string) {
  if (!name) return "?";
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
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

function CreatePoolDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect Pool</DialogTitle>
          <DialogDescription>Add your inference providers which will power your apps.</DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}

type RibbonEntityPopoverInteractiveProps = {
  activeEntity: RibbonEntity | null;
  entities: RibbonEntity[];
  entityKind: EntityKind;
  activeWorkspace: Workspace | null;
  availableWorkspaces: Workspace[];
  user: User | null;
};

export default function RibbonEntityPopoverInteractive({
  activeEntity,
  entities,
  entityKind,
  activeWorkspace,
  availableWorkspaces,
  user,
}: RibbonEntityPopoverInteractiveProps) {
  const router = useRouter();
  const { setActiveWorkspace, setWorkspaceData } = useWorkspaceProvider();
  const { setUser } = useUserProvider();
  const [open, setOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    setUser(user);
    setWorkspaceData(activeWorkspace, availableWorkspaces);
  }, [user, activeWorkspace, availableWorkspaces]);

  const selectEntity = async (entity: RibbonEntity) => {
    setOpen(false);
    if (entityKind === "workspace") {
      void setActiveWorkspace(entity.id);
      return;
    }
    router.push(`/${entityKind}/${entity.id}`);
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger>
          <div className="flex items-center gap-2 leading-none transition-all rounded-sm hover:bg-muted p-1 pr-2.5">
            {entityKind === "workspace" && activeEntity && (
              <Image
                src={activeEntity.logoUrl ?? `/api/workspace-logo/${activeEntity.id}`}
                alt=""
                width={20}
                height={20}
                unoptimized
                className="rounded-xs h-[25px] w-[25px] shrink-0 object-cover"
              />
            )}
            <p className="text-sm truncate max-w-[140px] md:max-w-[250px] w-full">
              {activeEntity?.name ?? ""}
            </p>
            <ChevronDown size={16} />
          </div>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-fit md:max-w-70">
          {entities.map((entity) => (
            <div
              key={entity.id}
              onClick={() => void selectEntity(entity)}
              className={cn(
                "flex items-center gap-2 leading-none transition-all rounded-sm hover:bg-input/50 p-1 pr-2.5 cursor-pointer",
                entity.id === activeEntity?.id && "bg-input/80",
              )}
            >
              {entityKind === "workspace" ? (
                <Image
                  src={entity.logoUrl ?? `/api/workspace-logo/${entity.id}`}
                  alt=""
                  width={27}
                  height={27}
                  unoptimized
                  className="rounded-xs h-[27px] w-[27px] shrink-0 object-cover"
                />
              ) : (
                <div className="text-background rounded-xs p-1 flex items-center justify-center text-[11px] h-[27px] w-[27px] bg-foreground shrink-0">
                  {initials(entity.name)}
                </div>
              )}
              <p className="text-sm truncate w-full">{entity.name}</p>
            </div>
          ))}
          <Button
            variant="ghost"
            // size="sm"
            className="rounded-sm justify-start"
            onClick={() => {
              setOpen(false);
              setCreateOpen(true);
            }}
          >
            <PlusIcon />
            {entityKind === "workspace" ? "Create workspace" : entityKind === "card" ? "Create card" : "Create pool"}
          </Button>
        </PopoverContent>
      </Popover>

      {entityKind == "workspace" &&
        <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />}
      {entityKind == "card" &&
        <CreateCardDialog open={createOpen} onOpenChange={setCreateOpen} />
      }
      {entityKind == "pool" &&
        <CreatePoolDialog open={createOpen} onOpenChange={setCreateOpen} />
      }
    </>
  );
}
