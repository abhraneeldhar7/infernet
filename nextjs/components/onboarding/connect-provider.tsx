import Image from "next/image";
import { useState } from "react";
import { toast } from "sonner";

import { providerLogos, type ProviderLogoKey } from "@/lib/provider-logos";
import { providerService, type ProviderInfo } from "@/lib/services/provider";
import type { UserProvider } from "@/lib/schema";
import { cn } from "@/lib/utils";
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

type ConnectProviderProps = {
  providers: ProviderInfo[];
  workspaceId: string;
  userProviders: UserProvider[];
  onUserProvidersChange: (providers: UserProvider[]) => void;
  onDone: () => void;
};

const providerLinks: Record<string, { url: string; label: string }> = {
  opencode: { url: "https://opencode.ai/console/account", label: "OpenCode Console" },
  nvidia: { url: "https://build.nvidia.com/settings/api-keys", label: "NVIDIA" },
  vercel: { url: "https://vercel.com/ai-gateway", label: "Vercel AI Gateway" },
  google: { url: "https://aistudio.google.com/api-keys", label: "Google AI Studio" },
  openrouter: { url: "https://openrouter.ai/workspaces/default/keys", label: "OpenRouter" },
  openai: { url: "https://platform.openai.com/api-keys", label: "OpenAI" },
  anthropic: { url: "https://platform.claude.com/keys/api-keys", label: "Anthropic" },
  kimi: { url: "https://platform.kimi.ai/console/api-keys", label: "Kimi" },
  deepseek: { url: "https://platform.deepseek.com/api_keys", label: "DeepSeek" },
};

export default function ConnectProvider({
  providers,
  workspaceId,
  userProviders,
  onUserProvidersChange,
  onDone,
}: ConnectProviderProps) {
  const [openConnectKey, setOpenConnectKey] = useState<string | null>(null);
  const [connectApiKey, setConnectApiKey] = useState("");
  const [connectLoading, setConnectLoading] = useState<string | null>(null);
  const [continuing, setContinuing] = useState(false);

  const [openDisconnectConfirmKey, setOpenDisconnectConfirmKey] = useState<string | null>(null);
  const [disconnectLoading, setDisconnectLoading] = useState<string | null>(null);

  const [connectError, setConnectError] = useState<string | null>(null);

  const upsertProvider = (list: UserProvider[], updated: UserProvider) =>
    list.some((p) => p.provider_id === updated.provider_id)
      ? list.map((p) => (p.provider_id === updated.provider_id ? updated : p))
      : [...list, updated];

  const isConnected = (providerKey: string) =>
    userProviders.some((p) => p.provider_key === providerKey && p.encrypted_key !== null);

  const connectedCount = userProviders.filter((p) => p.encrypted_key !== null).length;

  const handleConnect = async (key: string, event: React.FormEvent) => {
    event.preventDefault();
    setConnectError(null);
    if (connectLoading === key || !connectApiKey) return;

    setConnectLoading(key);
    try {
      const result = await providerService.connect(workspaceId, {
        provider_key: key,
        api_key: connectApiKey,
        name: providers.find((p) => p.provider_data.key === key)?.provider_data.label ?? key
      });

      setOpenConnectKey(null);
      setConnectApiKey("");
      onUserProvidersChange(upsertProvider(userProviders, result));
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Failed to connect provider";
      setConnectError(message);
    } finally {
      setConnectLoading(null);
    }
  };

  const handleDisconnect = async (key: string) => {
    if (disconnectLoading === key) return;

    const linked = userProviders.find((p) => p.provider_key === key && p.encrypted_key !== null);
    if (!linked) return;

    setDisconnectLoading(key);
    try {
      await providerService.remove(linked.provider_id);
      onUserProvidersChange(
        userProviders.filter((provider) => provider.provider_id !== linked.provider_id),
      );
      setOpenDisconnectConfirmKey(null);
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Failed to disconnect provider");
    } finally {
      setDisconnectLoading(null);
    }
  };

  const handleRefreshAndDone = async () => {
    if (connectedCount === 0 || continuing) return;
    setContinuing(true);
    try {
      const fresh = await providerService.list(workspaceId);
      onUserProvidersChange(fresh);
      onDone();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Failed to refresh providers");
    } finally {
      setContinuing(false);
    }
  };

  return (
    <div className="w-full flex flex-col gap-5 relative overflow-hidden">
      <div className="space-y-2">
        <h1 className="text-xl fadeInUp leading-none">
          Connect your providers
        </h1>
        <p className="text-sm text-foreground/80">Add at-least one provider to begin using infernet. Your api keys are encrypted in database, don&apos;t worry.</p>
      </div>

      <div className="flex flex-col gap-1 w-full">
        {providers.map(({ provider_data, models_count }) => {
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
                          <DialogTitle>
                            Disconnect {provider_data.label}?
                          </DialogTitle>
                          <DialogDescription>
                            This will remove the stored api key for {provider_data.label}.
                          </DialogDescription>
                        </DialogHeader>
                        <DialogFooter>
                          <Button
                            variant="outline"
                            onClick={() => setOpenDisconnectConfirmKey(null)}
                            disabled={disconnectLoading === provider_data.key}
                          >
                            Cancel
                          </Button>
                          <Button
                            onClick={() => handleDisconnect(provider_data.key)}
                            loading={disconnectLoading === provider_data.key}
                            disabled={disconnectLoading === provider_data.key}
                          >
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
                          {connectError === null ?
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
                            </> :
                            <p className="text-sm text-wrap break-all w-full p-5">
                              {connectError}
                            </p>
                          }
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

      <div className="fixed transition-all z-5 left-0 w-full py-5 backdrop-blur-[30px] bottom-0 w-full">
        <div className="mx-auto max-w-[450px]">
          <Button
            disabled={connectedCount === 0}
            className="w-full"
            size="lg"
            loading={continuing}
            onClick={handleRefreshAndDone}
          >
            Continue
          </Button>
        </div>
      </div>

    </div>
  )
}
