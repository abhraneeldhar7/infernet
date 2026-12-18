"use client";

import Image from "next/image";
import { useState, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";

import { providerService } from "@/lib/services/provider";
import type { ProviderInfo } from "@/lib/services/provider";
import type { UserProvider, Workspace } from "@/lib/schema";
import { providerLinks, providerLogos, type ProviderLogoKey } from "@/lib/providers-catalog";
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
import { Input } from "../ui/input";
import { ClipboardListIcon, XIcon } from "lucide-react";
import { AppLogo } from "../appLogo";
import Link from "next/link";

type ConnectProviderScreenProps = {
  activeWorkspace: Workspace;
  catalogue: ProviderInfo[];
  connectedUserProviders: UserProvider[];
  setConnectedUserProviders: Dispatch<SetStateAction<UserProvider[]>>;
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
  const [connectApiKey, setConnectApiKey] = useState("");
  const [connectLoading, setConnectLoading] = useState<string | null>(null);
  const [openDisconnectConfirmKey, setOpenDisconnectConfirmKey] = useState<string | null>(null);
  const [disconnectLoading, setDisconnectLoading] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isConnected = (providerKey: string) =>
    connectedUserProviders.some((p) => p.provider_key === providerKey);

  const connectedCount = connectedUserProviders.length;

  const handleConnect = async (key: string, event: React.FormEvent) => {
    event.preventDefault();
    setConnectError(null);
    if (connectLoading === key || !connectApiKey) return;

    setConnectLoading(key);
    try {
      const providerInfo = catalogue.find((p) => p.provider_data.key === key);
      const updated = await providerService.connect(activeWorkspace.workspace_id, {
        provider_key: key,
        api_key: connectApiKey,
        name: providerInfo?.provider_data.label ?? key,
      });

      setConnectedUserProviders((prev: UserProvider[]) => {
        const existing = prev.findIndex((p: UserProvider) => p.provider_id === updated.provider_id);
        if (existing >= 0) {
          const next = [...prev];
          next[existing] = updated;
          return next;
        }
        return [...prev, updated];
      });

      setOpenConnectKey(null);
      setConnectApiKey("");
    } catch (caught) {
      setConnectError(getErrorMessage(caught, "Failed to connect provider"));
    } finally {
      setConnectLoading(null);
    }
  };

  const handleDisconnect = async (key: string) => {
    if (disconnectLoading === key) return;

    const linked = connectedUserProviders.find((p) => p.provider_key === key);
    if (!linked) return;

    setDisconnectLoading(key);
    try {
      await providerService.remove(linked.provider_id);

      setConnectedUserProviders((prev: UserProvider[]) =>
        prev.filter((p: UserProvider) => p.provider_id !== linked.provider_id),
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
        <p className="text-sm text-foreground/80">Add at-least one provider to begin using infernet. Your api keys are encrypted in database, don&apos;t worry.</p>
      </div>

      <div className="flex flex-col gap-1 w-full">
        {catalogue.map(({ provider_data, models_count }) => {
          const logo = providerLogos[provider_data.key as ProviderLogoKey];
          const isLinked = isConnected(provider_data.key);
          const link = providerLinks[provider_data.key];

          return (
            <div
              key={provider_data.key}
              className="fadeInUp p-3 bg-muted/30 rounded-sm flex items-center justify-between"
            >
              <div className="flex flex-col gap-3">
                <span className="text-[0.6em] text-foreground/50 font-semibold leading-none">{provider_data.label}</span>
                <div className="flex gap-10">
                  <Image
                    src={logo.src}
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
                    <Dialog
                      open={openConnectKey === provider_data.key}
                      onOpenChange={(next) => {
                        if (next) {
                          setConnectApiKey("");
                          setConnectError(null);
                        }
                        setOpenConnectKey(next ? provider_data.key : null);
                      }}
                    >
                      <Button size="sm" onClick={() => { setConnectApiKey(""); setConnectError(null); setOpenConnectKey(provider_data.key); }}>Connect</Button>
                      <DialogContent className="pt-17" showCloseButton={connectLoading === null}>
                        <DialogHeader>
                          <DialogTitle>Connect your {provider_data.label} account</DialogTitle>
                          <DialogDescription>Go to {<Link href={link.url} target="_blank" rel="noopener noreferrer" className="text-foreground/80 mx-0.5">{link.label}</Link>} for your key</DialogDescription>
                        </DialogHeader>

                        <div className="h-50 rounded-md w-full bg-muted/60 flex items-center gap-5 justify-center relative overflow-hidden">
                          {connectError === null ? (
                            <>
                              <AppLogo className="w-12" />
                              <XIcon size={20} />
                              <Image
                                src={logo.src}
                                alt={provider_data.key}
                                width={200}
                                height={200}
                                preload
                                className={cn("size-12 object-contain", logo.light_invert && "invert dark:invert-0", logo.dark_invert && "invert-0 dark:invert")}
                              />
                              <div className="absolute bottom-0 translate-y-[50%] left-0 w-full h-10 bg-primary rounded-[50%] blur-[80px]" />
                            </>
                          ) : (
                            <p className="text-sm text-wrap break-all w-full p-5">{connectError}</p>
                          )}
                        </div>
                        <DialogFooter grid={false}>
                          <form onSubmit={(event) => handleConnect(provider_data.key, event)} className="w-full flex gap-2">
                            <div className="relative flex-1">
                              <Input autoFocus type="password" placeholder="Paste in your api key here..." value={connectApiKey} onChange={(event) => setConnectApiKey(event.target.value)} className="w-full bg-background pl-9" disabled={connectLoading !== null} />
                              <div className="absolute top-0 left-0 h-full z-2 p-2.5 flex items-center justify-center text-muted-foreground">
                                <ClipboardListIcon size={18} />
                              </div>
                            </div>
                            <Button type="submit" className="w-25" loading={connectLoading === provider_data.key} disabled={!connectApiKey || connectLoading !== null}>
                              Connect
                            </Button>
                          </form>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className={cn("fixed transition-all z-5 left-0 w-full py-5 backdrop-blur-[30px] bottom-0 w-full", connectedCount === 0 && "bottom-[-100px]")}>
        <div className="mx-auto max-w-[450px]">
          <Button disabled={connectedCount === 0} className="w-full" size="lg" loading={loading} onClick={() => {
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
