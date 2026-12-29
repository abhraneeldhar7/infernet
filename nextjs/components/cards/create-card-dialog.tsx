"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import AccessCard from "@/components/cards/access-card";
import CreateCardForm, {
  CreateCardButton,
  CreateCardProviderConnectDialog,
  SaveCardKeyButton,
  SaveCardKeyFields,
  SaveCardKeyHeader,
  type CreateCardFormCard,
  useCreateCardForm,
} from "@/components/cards/create-card-form";
import { TransitionBox } from "@/components/shared/transition-box";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDashboard } from "@/components/context/dashboard-provider";
import type { ProviderInfo, UserProviderDetails } from "@/lib/services/provider";
import type { CardDetails } from "@/lib/services/card";
import type { User, Workspace } from "@/lib/entity";
import { cn } from "@/lib/utils";
import { NEW_CARD_DEFAULTS } from "@/lib/defaults/card";

type CreateCardDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export default function CreateCardDialog({
  open,
  onOpenChange,
}: CreateCardDialogProps) {
  const {
    user,
    activeWorkspace,
    getConnectedProviders,
    getAvailableProviders,
    getConnectedProvidersCache,
    getAvailableProvidersCache,
    upsertCard,
    upsertProvider,
  } = useDashboard();
  const router = useRouter();

  useEffect(() => {
    if (!activeWorkspace) return;
    void Promise.all([getConnectedProviders(), getAvailableProviders()]).catch(() => { });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspace]);

  if (!user || !activeWorkspace) return null;

  const providers = getConnectedProvidersCache() ?? [];
  const catalogue = getAvailableProvidersCache() ?? [];

  return (
    <CreateCardDialogContent
      open={open}
      onOpenChange={onOpenChange}
      activeWorkspace={activeWorkspace}
      user={user}
      catalogue={catalogue}
      connectedUserProviders={providers}
      upsertProvider={upsertProvider}
      onComplete={(card) => {
        upsertCard(card);
        onOpenChange(false);
        router.refresh();
      }}
    />
  );
}

type CreateCardDialogContentProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeWorkspace: Workspace;
  user: User;
  catalogue: ProviderInfo[];
  connectedUserProviders: UserProviderDetails[];
  upsertProvider: (provider: UserProviderDetails) => void;
  onComplete: (card: CardDetails) => void;
};

function CreateCardDialogContent({
  open,
  onOpenChange,
  activeWorkspace,
  user,
  catalogue,
  connectedUserProviders,
  upsertProvider,
  onComplete,
}: CreateCardDialogContentProps) {
  const [connectLoading, setConnectLoading] = useState(false);
  const initialProvider = connectedUserProviders[0];
  const [card, setCard] = useState<CreateCardFormCard>({
    name: NEW_CARD_DEFAULTS.name,
    mode: "auto",
    allowed_provider_ids: initialProvider ? [initialProvider.provider_id] : [],
    fixed_model_id: null,
    token_limit: null,
    token_limit_window: NEW_CARD_DEFAULTS.token_limit_window,
  });

  useEffect(() => {
    const firstProvider = connectedUserProviders[0];
    if (!firstProvider) return;
    setCard((previous) =>
      previous.allowed_provider_ids.length === 0
        ? { ...previous, allowed_provider_ids: [firstProvider.provider_id] }
        : previous,
    );
  }, [connectedUserProviders]);

  const form = useCreateCardForm({
    activeWorkspace,
    user,
    catalogue,
    connectedUserProviders,
    card,
    setCard,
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
                loading={form.saveLoading}
                onClick={() => void form.submit()}
              />
            </div>
          )}
          {form.step === "connect" && (
            <CreateCardProviderConnectDialog
              activeWorkspaceId={activeWorkspace.workspace_id}
              form={form}
              variant="inline"
              onLoadingChange={setConnectLoading}
              onConnected={upsertProvider}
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
