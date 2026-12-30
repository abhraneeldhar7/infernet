"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { providerService, type ProviderInfo, type UserProviderDetails } from "@/lib/services/provider";

import AccessCard from "@/components/cards/access-card";
import CreateCardForm, {
  CreateCardButton,
  SaveCardKeyButton,
  SaveCardKeyFields,
  SaveCardKeyHeader,
  type CreateCardFormCard,
  useCreateCardForm,
} from "@/components/cards/create-card-form";
import {
  ConnectProviderActions,
  ConnectProviderFormContent,
  useConnectProviderForm,
} from "@/components/providers/connect-provider-dialog";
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
    currentUser,
    activeWorkspace,
    connectedProviders,
    getConnectedProviders,
    upsertCard,
    upsertProvider,
  } = useDashboard();
  const router = useRouter();
  const user = currentUser?.user ?? null;
  const [catalogue, setCatalogue] = useState<ProviderInfo[]>([]);

  useEffect(() => {
    if (!activeWorkspace) return;
    void Promise.all([getConnectedProviders(), providerService.catalogue()])
      .then(([, data]) => setCatalogue(data))
      .catch(() => { });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspace]);

  if (!user || !activeWorkspace) return null;

  const providers = connectedProviders.items;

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
  const connect = useConnectProviderForm({
    activeWorkspaceId: activeWorkspace.workspace_id,
    provider: form.connectProvider,
    onConnected: (updated) => {
      form.handleProviderConnected(updated);
      upsertProvider(updated);
    },
    onDone: form.cancelConnect,
    onLoadingChange: setConnectLoading,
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
          form.step === "form" && "pb-5",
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
              className="mt-5"
                disabled={!form.canSubmit}
                loading={form.saveLoading}
                onClick={() => void form.submit()}
              />
            </div>
          )}
          {form.step === "connect" && <ConnectProviderFormContent state={connect} />}
          {form.step === "key" && <SaveCardKeyFields apiKey={form.apiKey ?? ""} />}
        </TransitionBox>

        {form.step !== "form" && (
          <DialogFooter grid={form.step === "connect"} className="left-0">
            {form.step === "key" && <SaveCardKeyButton form={form} />}
            {form.step === "connect" && (
              <ConnectProviderActions state={connect} onCancel={form.cancelConnect} />
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
