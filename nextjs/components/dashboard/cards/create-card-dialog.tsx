"use client";

import CreateCard from "@/components/dashboard/cards/create-card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useUserProvider } from "@/components/providers/user-provider";
import type { ProviderInfo } from "@/lib/services/provider";
import type { CardWithNames } from "@/lib/services/card";
import type { UserProvider, Workspace } from "@/lib/schema";

type CreateCardDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeWorkspaceId: string;
  catalogue: ProviderInfo[];
  availablePools: UserProvider[];
  onComplete: (card: CardWithNames) => void;
};

export default function CreateCardDialog({
  open,
  onOpenChange,
  activeWorkspaceId,
  catalogue,
  availablePools,
  onComplete,
}: CreateCardDialogProps) {
  const { user } = useUserProvider();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="pb-5">
        <DialogHeader>
          <DialogTitle>Create card</DialogTitle>
          <DialogDescription>You create one card per app to power and monitor it.
          </DialogDescription>
        </DialogHeader>
        {user && (
          <CreateCard
            activeWorkspace={{ workspace_id: activeWorkspaceId } as Workspace}
            user={user}
            catalogue={catalogue}
            connectedUserProviders={availablePools}
            onComplete={onComplete}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
