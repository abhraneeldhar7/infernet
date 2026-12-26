"use client";

import type { Dispatch, SetStateAction } from "react";

import AccessCard from "@/components/access-card/access-card";
import CreateCardForm, {
  CreateCardButton,
  SaveCardKeyButton,
  SaveCardKeyFields,
  SaveCardKeyHeader,
  useCreateCardForm,
} from "@/components/dashboard/cards/create-card-form";
import ConnectProviderDialog from "@/components/dashboard/providers/connect-provider-dialog";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from "@/components/ui/dialog";
import type { Workspace, User } from "@/lib/entity";
import type { ProviderInfo, UserProviderDetails } from "@/lib/services/provider";

type CreateCardScreenProps = {
  activeWorkspace: Workspace;
  user: User;
  catalogue: ProviderInfo[];
  connectedUserProviders: UserProviderDetails[];
  setConnectedUserProviders: Dispatch<SetStateAction<UserProviderDetails[]>>;
  onFinishOnboarding: () => Promise<void>;
};

export default function CreateCardScreen({
  activeWorkspace,
  user,
  catalogue,
  connectedUserProviders,
  setConnectedUserProviders,
  onFinishOnboarding,
}: CreateCardScreenProps) {
  const form = useCreateCardForm({
    activeWorkspace,
    user,
    catalogue,
    connectedUserProviders,
    setConnectedUserProviders,
    onComplete: async () => {
      await onFinishOnboarding();
    },
  });

  return (
    <div className="w-full flex flex-col gap-5 relative overflow-hidden pt-30">
      <div className="space-y-2">
        <h1 className="text-xl fadeInUp leading-none">Create your access card</h1>
        <p className="text-sm text-muted-foreground">
          You create one card per app to power and monitor it.
        </p>
      </div>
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

      {form.connectProvider && (
        <ConnectProviderDialog
          activeWorkspaceId={activeWorkspace.workspace_id}
          provider={form.connectProvider}
          open={form.step === "connect"}
          onOpenChange={(next) => {
            if (!next) form.cancelConnect();
          }}
          onConnected={form.handleProviderConnected}
        />
      )}

      <Dialog open={form.step === "key"} onOpenChange={() => { }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <SaveCardKeyHeader />
          </DialogHeader>
          <SaveCardKeyFields form={form} />
          <DialogFooter grid={false}>
            <SaveCardKeyButton form={form} />
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
