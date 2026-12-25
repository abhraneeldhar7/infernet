"use client";

import Image from "next/image";
import { useState, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";

import { providerService } from "@/lib/services/provider";
import type { ProviderInfo, UserProviderDetails } from "@/lib/services/provider";
import type { Workspace } from "@/lib/entity";
import { providerCatalog, type ProviderCatalogKey } from "@/lib/providers-catalog";
import { cn } from "@/lib/utils";
import { getErrorMessage } from "@/lib/errors";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { XIcon } from "lucide-react";
import ConnectProviderDialog from "@/components/dashboard/providers/connect-provider-dialog";

type ConnectProviderScreenProps = {
  activeWorkspace: Workspace;
  catalogue: ProviderInfo[];
  connectedUserProviders: UserProviderDetails[];
  setConnectedUserProviders: Dispatch<SetStateAction<UserProviderDetails[]>>;
  setCurrentScreen: (screen: "connect-provider" | "create-card") => void;
};

export default function ConnectProviderScreen({
  activeWorkspace,
  catalogue,
  connectedUserProviders,
  setConnectedUserProviders,
  setCurrentScreen,
}: ConnectProviderScreenProps) {
  const [openConnectKey, setOpenConnectKey] = useState<string | null>(null);
  const [openDisconnectConfirmKey, setOpenDisconnectConfirmKey] = useState<string | null>(null);
  const [disconnectLoading, setDisconnectLoading] = useState<string | null>(null);

  const isConnected = (providerKey: string) =>
    connectedUserProviders.some((p) => p.provider_key === providerKey);

  const connectedCount = connectedUserProviders.length;

  const handleDisconnect = async (key: string) => {
    if (disconnectLoading === key) return;

    const linked = connectedUserProviders.find((p) => p.provider_key === key);
    if (!linked) return;

    setDisconnectLoading(key);
    try {
      await providerService.delete(linked.provider_id);

      setConnectedUserProviders((prev: UserProviderDetails[]) =>
        prev.filter((p: UserProviderDetails) => p.provider_id !== linked.provider_id),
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
      <div className="space-y-2">
        <h1 className="text-xl fadeInUp leading-none">Connect your providers</h1>
        <p className="text-sm text-muted-foreground">Add at-least one provider to begin using infernet. Your api keys are encrypted in database, don&apos;t worry.</p>
      </div>

      <div className="flex flex-col gap-1 w-full">
        {catalogue.map(({ provider_data, models_count }) => {
          const logo = providerCatalog[provider_data.key as ProviderCatalogKey]?.image;
          const isLinked = isConnected(provider_data.key);

          return (
            <div
              key={provider_data.key}
              className="fadeInUp p-3 bg-muted rounded-sm flex items-center justify-between"
            >
              <div className="flex flex-col gap-3">
                <span className="text-[0.6em] text-foreground/50 font-semibold leading-none">{provider_data.label}</span>
                <div className="flex gap-10">
                  <Image
                    src={logo.url}
                    alt={provider_data.key}
                    width={200}
                    height={200}
                    preload
                    className={cn("size-8 object-contain", logo.light_invert && "invert dark:invert-0", logo.dark_invert && "invert-0 dark:invert")}
                  />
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
                        setConnectedUserProviders((prev: UserProviderDetails[]) => {
                          const existing = prev.findIndex((p: UserProviderDetails) => p.provider_id === updated.provider_id);
                          if (existing >= 0) {
                            const next = [...prev];
                            next[existing] = updated;
                            return next;
                          }
                          return [...prev, updated];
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

      <div className={cn("fixed transition-all z-5 left-0 w-full py-5 backdrop-blur-[30px] bottom-0 w-full", connectedCount === 0 && "bottom-[-100px]")}>
        <div className="mx-auto max-w-[450px]">
          <Button disabled={connectedCount === 0} className="w-full" size="lg" onClick={() => {
            if (connectedCount == 0) return;
            setCurrentScreen("create-card")
          }}>
            Continue
          </Button>
        </div>
      </div>
    </div>
  );
}
