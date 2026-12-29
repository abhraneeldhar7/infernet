"use client";

import { useState, type Dispatch, type SetStateAction } from "react";

import AccessCard from "@/components/cards/access-card";
import CreateCardForm, {
  CreateCardButton,
  CreateCardProviderConnectDialog,
  SaveCardKeyDialog,
  type CreateCardFormCard,
  useCreateCardForm,
} from "@/components/cards/create-card-form";
import type { Workspace, User } from "@/lib/entity";
import type { ProviderInfo, UserProviderDetails } from "@/lib/services/provider";
import ScreenTitle from "../shared/screen-title";
import { NEW_CARD_DEFAULTS } from "@/lib/defaults/card";

type CreateCardScreenProps = {
  activeWorkspace: Workspace;
  user: User;
  workspaceProviderCatalog: ProviderInfo[];
  connectedWorkspaceCatalog: UserProviderDetails[];
  setConnectedWorkspaceCatalog: Dispatch<SetStateAction<UserProviderDetails[]>>;
  onFinishOnboarding: () => Promise<void>;
};

export default function CreateCardScreen({
  activeWorkspace,
  user,
  workspaceProviderCatalog,
  connectedWorkspaceCatalog,
  setConnectedWorkspaceCatalog,
  onFinishOnboarding,
}: CreateCardScreenProps) {
  const initialProvider = connectedWorkspaceCatalog[0];
  const [card, setCard] = useState<CreateCardFormCard>({
    name: NEW_CARD_DEFAULTS.name,
    mode: "auto",
    allowed_provider_ids: initialProvider ? [initialProvider.provider_id] : [],
    fixed_model_id: null,
    token_limit: null,
    token_limit_window: NEW_CARD_DEFAULTS.token_limit_window,
  });

  const form = useCreateCardForm({
    activeWorkspace,
    user,
    catalogue: workspaceProviderCatalog,
    connectedUserProviders: connectedWorkspaceCatalog,
    setConnectedUserProviders: setConnectedWorkspaceCatalog,
    card,
    setCard,
    onComplete: async () => {
      await onFinishOnboarding();
    },
  });

  return (
    <div className="w-full flex flex-col gap-5 relative overflow-hidden pt-30 pb-20">

      <ScreenTitle title="Create your access card" description="You create one card per app to power and monitor it." />


      <div className="fadeInUp w-full" style={{ animationDelay: "100ms" }}>
        <AccessCard card={form.previewCard} />
      </div>

      <CreateCardForm form={form} />

      <div className="fixed transition-all z-5 left-0 w-full p-5 backdrop-blur-[30px] bottom-0 w-full">
        <div className="mx-auto max-w-[450px]">
          <CreateCardButton
            disabled={!form.canSubmit}
            loading={form.saveLoading}
            onClick={() => void form.submit()}
          />
        </div>
      </div>

      <CreateCardProviderConnectDialog
        activeWorkspaceId={activeWorkspace.workspace_id}
        form={form}
      />

      <SaveCardKeyDialog form={form} />

    </div>
  );
}
