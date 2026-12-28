"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";

import { providerService } from "@/lib/services/provider";
import type { ProviderInfo, UserProviderDetails } from "@/lib/services/provider";
import type { Workspace } from "@/lib/entity";
import { cn } from "@/lib/utils";
import { getErrorMessage } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { ProviderLogo } from "@/components/ui/provider-logo";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { XIcon } from "lucide-react";
import ConnectProviderDialog from "@/components/providers/connect-provider-dialog";
import ScreenTitle from "../shared/screen-title";

type ConnectProviderScreenProps = {
  activeWorkspace: Workspace;
  workspaceProviderCatalog: ProviderInfo[];
  connectedWorkspaceCatalog: UserProviderDetails[];
  setConnectedWorkspaceCatalog: Dispatch<SetStateAction<UserProviderDetails[]>>;
  setOnboardingScreen: (screen: "connect-provider" | "create-card") => void;
};

export default function ConnectProviderScreen({
  activeWorkspace,
  workspaceProviderCatalog,
  connectedWorkspaceCatalog,
  setConnectedWorkspaceCatalog,
  setOnboardingScreen,
}: ConnectProviderScreenProps) {
  const [openConnectKey, setOpenConnectKey] = useState<string | null>(null);
  const [openDisconnectConfirmKey, setOpenDisconnectConfirmKey] = useState<string | null>(null);
  const [disconnectLoading, setDisconnectLoading] = useState<string | null>(null);

  const isConnected = (providerKey: string) =>
    connectedWorkspaceCatalog.some((provider) => provider.provider_key === providerKey);

  const connectedCount = connectedWorkspaceCatalog.length;

  const handleDisconnect = async (providerKey: string) => {
    if (disconnectLoading === providerKey) return;

    const connectedProvider = connectedWorkspaceCatalog.find(
      (provider) => provider.provider_key === providerKey,
    );
    if (!connectedProvider) return;

    setDisconnectLoading(providerKey);
    try {
      await providerService.delete(connectedProvider.provider_id);

      setConnectedWorkspaceCatalog((previous: UserProviderDetails[]) =>
        previous.filter(
          (provider: UserProviderDetails) =>
            provider.provider_id !== connectedProvider.provider_id,
        ),
      );

      setOpenDisconnectConfirmKey(null);
    } catch (caught) {
      toast.error(getErrorMessage(caught, "Failed to disconnect provider"));
    } finally {
      setDisconnectLoading(null);
    }
  };

  return (
    <div className="w-full flex flex-col gap-5 relative overflow-hidden pt-30 pb-20">

      <ScreenTitle title="Connect your providers" description="Add at-least one provider to begin using infernet. Your api keys are encrypted in database, don't worry." />

      <div className="flex flex-col gap-1 w-full">
        {workspaceProviderCatalog.map(({ provider_data, models_count }) => {
          const isLinked = isConnected(provider_data.key);

          return (
            <div
              key={provider_data.key}
              className="fadeInUp p-3 bg-muted rounded-sm flex items-center justify-between"
            >
              <div className="flex flex-col gap-3">
                <span className="text-[0.6em] text-foreground/50 font-semibold leading-none">{provider_data.label}</span>
                <div className="flex gap-10">
                  <ProviderLogo providerKey={provider_data.key} />
                  <div className="flex flex-col gap-2">
                    <span className="text-sm leading-none">{models_count.free} <span className="opacity-80 ml-1">free models</span></span>
                    <span className="text-sm leading-none">{models_count.total} <span className="opacity-80 ml-1">total models</span></span>
                  </div>
                </div>
              </div>

              <div className="px-3">
                {isLinked ? (
                  <>
                    <Button variant="secondary" className="bg-background" size="icon-sm" onClick={() => setOpenDisconnectConfirmKey(provider_data.key)}>
                      <XIcon />
                    </Button>
                    <Dialog
                      open={openDisconnectConfirmKey === provider_data.key}
                      onOpenChange={(next) => {
                        if (disconnectLoading === provider_data.key) return;
                        setOpenDisconnectConfirmKey(next ? provider_data.key : null);
                      }}
                    >
                      <DialogContent showCloseButton={false}>
                        <DialogHeader>
                          <DialogTitle>Disconnect {provider_data.label}?</DialogTitle>
                          <DialogDescription>
                            This will remove the stored api key for {provider_data.label}.
                          </DialogDescription>
                        </DialogHeader>
                        <DialogFooter>
                          <Button variant="secondary" className="bg-background" onClick={() => setOpenDisconnectConfirmKey(null)} disabled={disconnectLoading === provider_data.key}>
                            Cancel
                          </Button>
                          <Button onClick={() => handleDisconnect(provider_data.key)} loading={disconnectLoading === provider_data.key} disabled={disconnectLoading === provider_data.key}>
                            Disconnect
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </>
                ) : (
                  <>
                    <Button size="sm" onClick={() => setOpenConnectKey(provider_data.key)}>Connect</Button>
                    <ConnectProviderDialog
                      activeWorkspaceId={activeWorkspace.workspace_id}
                      provider={{ provider_data, models_count }}
                      open={openConnectKey === provider_data.key}
                      onOpenChange={(next) => setOpenConnectKey(next ? provider_data.key : null)}
                      onConnected={(updated) => {
                        setConnectedWorkspaceCatalog((previous: UserProviderDetails[]) => {
                          const existingIndex = previous.findIndex(
                            (provider: UserProviderDetails) =>
                              provider.provider_id === updated.provider_id,
                          );
                          if (existingIndex >= 0) {
                            const nextCatalog = [...previous];
                            nextCatalog[existingIndex] = updated;
                            return nextCatalog;
                          }
                          return [...previous, updated];
                        });
                      }}
                    />
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className={cn("fixed transition-all z-5 left-0 w-full p-5 backdrop-blur-[30px] bottom-0 w-full", connectedCount === 0 && "bottom-[-100px]")}>
        <div className="mx-auto max-w-[450px]">
          <Button disabled={connectedCount === 0} className="w-full" size="lg" onClick={() => {
            if (connectedCount == 0) return;
            setOnboardingScreen("create-card")
          }}>
            Continue
          </Button>
        </div>
      </div>
    </div>
  );
}
