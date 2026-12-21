"use client";

import CreateCard from "@/components/dashboard/cards/create-card";
import type { Workspace, User, UserProvider } from "@/lib/schema";
import type { ProviderInfo } from "@/lib/services/provider";

type CreateCardScreenProps = {
  activeWorkspace: Workspace;
  user: User;
  catalogue: ProviderInfo[];
  connectedUserProviders: UserProvider[];
  onFinishOnboarding: () => Promise<void>;
};

export default function CreateCardScreen({
  activeWorkspace,
  user,
  catalogue,
  connectedUserProviders,
  onFinishOnboarding,
}: CreateCardScreenProps) {
  return (
    <div className="w-full flex flex-col gap-5 relative overflow-hidden pt-30">
      <div className="space-y-2">
        <h1 className="text-xl fadeInUp leading-none">Create your access card</h1>
        <p className="text-sm text-foreground/80">
          You create one card per app to power and monitor it.
        </p>
      </div>
      <CreateCard
        activeWorkspace={activeWorkspace}
        user={user}
        catalogue={catalogue}
        connectedUserProviders={connectedUserProviders}
        onComplete={async (apiKey) => {
          await onFinishOnboarding();
        }}
      />
    </div>
  );
}
