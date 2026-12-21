"use client";

import { useState, type Dispatch, type SetStateAction } from "react";

import AccessCard from "@/components/access-card/access-card";
import CreateCardForm, {
  CreateCardButton,
  SaveCardKeyButton,
  SaveCardKeyFields,
  SaveCardKeyHeader,
  useCreateCardForm,
} from "@/components/dashboard/cards/create-card-form";
import {
  ConnectProviderContent,
  ConnectProviderHeader,
} from "@/components/dashboard/providers/connect-provider-dialog";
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
import type { ProviderInfo } from "@/lib/services/provider";
import type { CardWithNames } from "@/lib/services/card";
import { cn } from "@/lib/utils";
import type { UserProvider, Workspace } from "@/lib/schema";

type CreateCardDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeWorkspaceId: string;
  catalogue: ProviderInfo[];
  connectedUserProviders: UserProvider[];
  setConnectedUserProviders: Dispatch<SetStateAction<UserProvider[]>>;
  onComplete: (card: CardWithNames) => void;
};

export default function CreateCardDialog({
  open,
  onOpenChange,
  activeWorkspaceId,
  catalogue,
  connectedUserProviders,
  setConnectedUserProviders,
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
      setConnectedUserProviders={setConnectedUserProviders}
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
  setConnectedUserProviders,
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
    setConnectedUserProviders,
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
        <DialogHeader>
          {form.step === "form" && (
            <>
              <DialogTitle>Create card</DialogTitle>
              <DialogDescription>
                You create one card per app to power and monitor it.
              </DialogDescription>
            </>
          )}
          {form.step === "connect" && form.connectProvider && (
            <ConnectProviderHeader provider={form.connectProvider} />
          )}
          {form.step === "key" && <SaveCardKeyHeader />}
        </DialogHeader>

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
            <ConnectProviderContent
              activeWorkspaceId={activeWorkspaceId}
              provider={form.connectProvider}
              footer="inline"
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
