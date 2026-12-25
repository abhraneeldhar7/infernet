"use client";

import { useState } from "react";

import AccessCard from "@/components/access-card/access-card";
import CreateCardForm, {
  CreateCardButton,
  SaveCardKeyButton,
  SaveCardKeyFields,
  SaveCardKeyHeader,
  useCreateCardForm,
} from "@/components/dashboard/cards/create-card-form";
import ConnectProviderDialog from "@/components/dashboard/providers/connect-provider-dialog";
import { TransitionBox } from "@/components/shared/transition-box";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useUserProvider } from "@/components/providers/user-provider";
import type { ProviderInfo, UserProviderDetails } from "@/lib/services/provider";
import type { CardDetails } from "@/lib/services/card";
import type { Workspace } from "@/lib/entity";
import { cn } from "@/lib/utils";

type CreateCardDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeWorkspaceId: string;
  catalogue: ProviderInfo[];
  connectedUserProviders: UserProviderDetails[];
  onComplete: (card: CardDetails) => void;
};

export default function CreateCardDialog({
  open,
  onOpenChange,
  activeWorkspaceId,
  catalogue,
  connectedUserProviders,
  onComplete,
}: CreateCardDialogProps) {
  const { user } = useUserProvider();

  if (!user) return null;

  return (
    <CreateCardDialogContent
      open={open}
      onOpenChange={onOpenChange}
      activeWorkspaceId={activeWorkspaceId}
      user={user}
      catalogue={catalogue}
      connectedUserProviders={connectedUserProviders}
      onComplete={onComplete}
    />
  );
}

function CreateCardDialogContent({
  open,
  onOpenChange,
  activeWorkspaceId,
  user,
  catalogue,
  connectedUserProviders,
  onComplete,
}: CreateCardDialogProps & {
  user: NonNullable<ReturnType<typeof useUserProvider>["user"]>;
}) {
  const [connectLoading, setConnectLoading] = useState(false);
  const form = useCreateCardForm({
    activeWorkspace: { workspace_id: activeWorkspaceId } as Workspace,
    user,
    catalogue,
    connectedUserProviders,
    onComplete,
  });

  const handleOpenChange = (next: boolean) => {
    if (next) {
      onOpenChange(true);
      return;
    }
    if (form.step === "connect") {
      form.cancelConnect();
      return;
    }
    if (form.step === "key") return;
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className={cn(
          "max-h-[calc(100dvh-2rem)] overflow-auto",
          form.step !== "key" && "pb-5",
        )}
        showCloseButton={form.step !== "key" && !connectLoading}
      >
        {form.step !== "connect" && (
          <DialogHeader>
            {form.step === "form" && (
              <>
                <DialogTitle>Create card</DialogTitle>
                <DialogDescription>
                  You create one card per app to power and monitor it.
                </DialogDescription>
              </>
            )}
            {form.step === "key" && <SaveCardKeyHeader />}
          </DialogHeader>
        )}

        <TransitionBox stepKey={form.step} direction={form.stepDirection}>
          {form.step === "form" && (
            <div>
              <div className="fadeInUp w-full" style={{ animationDelay: "100ms" }}>
                <AccessCard card={form.previewCard} />
              </div>
              <CreateCardForm form={form} />
              <CreateCardButton
                disabled={!form.canSubmit}
                loading={form.loading}
                onClick={() => void form.submit()}
              />
            </div>
          )}
          {form.step === "connect" && form.connectProvider && (
            <ConnectProviderDialog
              activeWorkspaceId={activeWorkspaceId}
              provider={form.connectProvider}
              inline
              onConnected={form.handleProviderConnected}
              onClose={form.cancelConnect}
              onLoadingChange={setConnectLoading}
            />
          )}
          {form.step === "key" && <SaveCardKeyFields form={form} />}
        </TransitionBox>

        {form.step === "key" && (
          <DialogFooter grid={false}>
            <SaveCardKeyButton form={form} />
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
