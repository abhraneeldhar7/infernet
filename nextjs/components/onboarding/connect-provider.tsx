import Image from "next/image";
import { useState } from "react";
import Link from "next/link";

import { providerLogos, type ProviderLogoKey } from "@/lib/provider-logos";
import { providerService, type Provider, type ProviderInfo } from "@/lib/services/provider";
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
import { toast } from "sonner";
import { AppLogo } from "../appLogo";

type ConnectProviderProps = {
  providers: ProviderInfo[];
  workspaceId: string;
  linkedProviders: Provider[];
  onLinkedChange: (providers: Provider[]) => void;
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
  linkedProviders,
  onLinkedChange,
}: ConnectProviderProps) {
  const [openConnectKey, setOpenConnectKey] = useState<string | null>(null);
  const [connectApiKey, setConnectApiKey] = useState("");
  const [connectLoading, setConnectLoading] = useState(false);

  const [openDisconnectConfirmKey, setOpenDisconnectConfirmKey] = useState<string | null>(null);
  const [disconnectLoading, setDisconnectLoading] = useState(false);

  const upsertProvider = (list: Provider[], updated: Provider) =>
    list.map((p) => (p.provider_key === updated.provider_key ? updated : p));

  const removeProvider = (list: Provider[], key: string) => list.filter((p) => p.provider_key !== key);

  const handleConnect = async (key: string, event: React.FormEvent) => {
    event.preventDefault();
    if (connectLoading || !connectApiKey) return;

    setConnectLoading(true);
    try {
      const result = await providerService.connect(workspaceId, {
        provider_key: key,
        encrypted_key: connectApiKey,
        name: providers.find((p) => p.provider_data.key === key)?.provider_data.label ?? key
      });

      setConnectLoading(false);
      setOpenConnectKey(null);
      setConnectApiKey("");

      const exists = linkedProviders.some((p) => p.provider_key === key);
      const updated = exists ? upsertProvider(linkedProviders, result) : [...linkedProviders, result];
      onLinkedChange(updated);
    } catch (caught) {
      setConnectLoading(false);
      const message = caught instanceof Error ? caught.message : "Failed to connect provider";
      toast.error(message);
    }
  };

  const handleDisconnect = async (key: string) => {
    if (disconnectLoading) return;

    const linked = linkedProviders.find((p) => p.provider_key === key);
    if (!linked) return;

    setDisconnectLoading(true);
    try {
      await providerService.remove(linked.provider_id);

      setDisconnectLoading(false);
      setOpenDisconnectConfirmKey(null);

      onLinkedChange(removeProvider(linkedProviders, key));
    } catch (caught) {
      setDisconnectLoading(false);
      const message = caught instanceof Error ? caught.message : "Failed to disconnect provider";
      toast.error(message);
    }
  };

  return (
    <div className="w-full flex flex-col gap-5">
      <div className="space-y-2">
        <h1 className="text-xl fadeInUp leading-none">
          Connect your providers
        </h1>
        <p className="text-sm text-foreground/80">Lorem ipsum dolor sit amet, consectetur adipisicing elit. At consequuntur sed iure minus vitae officia accusamus voluptatibus saepe aut nam?</p>
      </div>

      <div className="flex flex-col gap-1 w-full">
        {providers.map(({ provider_data, models_count }) => {
          const logo = providerLogos[provider_data.key as ProviderLogoKey];
          const isLinked = linkedProviders.some((p) => p.provider_key === provider_data.key && p.encrypted_key !== null);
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
                    className={cn("size-8 object-contain", logo.invert && "invert")}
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
                    <Button variant="destructive" size="sm" onClick={() => setOpenDisconnectConfirmKey(provider_data.key)}>
                      <XIcon />
                    </Button>
                    <Dialog
                      open={openDisconnectConfirmKey === provider_data.key}
                      onOpenChange={(next) => {
                        if (disconnectLoading) return;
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
                            disabled={disconnectLoading}
                          >
                            Cancel
                          </Button>
                          <Button
                            onClick={() => handleDisconnect(provider_data.key)}
                            loading={disconnectLoading}
                            disabled={disconnectLoading}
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
                        if (connectLoading) return;
                        if (next) setConnectApiKey("");
                        setOpenConnectKey(next ? provider_data.key : null);
                      }}
                    >
                      <Button size="sm" onClick={() => { setConnectApiKey(""); setOpenConnectKey(provider_data.key); }}>Connect</Button>
                      <DialogContent className="pt-17" showCloseButton={!connectLoading}>
                        <DialogHeader>
                          <DialogTitle>Connect your {provider_data.label} account</DialogTitle>
                          <DialogDescription>Go to {<Link href={link.url} target="_blank" rel="noopener noreferrer" className="text-foreground/80 mx-1">{link.label}</Link>} for your key</DialogDescription>
                        </DialogHeader>


                        <div className="h-50 rounded-md w-full bg-muted/60 flex items-center gap-5 justify-center relative overflow-hidden">
                          <AppLogo className="w-12" />
                          <XIcon size={20} />
                          <Image
                            src={logo.src}
                            alt={provider_data.key}
                            width={200}
                            height={200}
                            preload
                            className={cn("size-12 object-contain", logo.invert && "invert")}
                          />
                          <div className="absolute bottom-0 translate-y-[50%] left-0 w-full h-15 bg-primary rounded-[50%] blur-[60px]"/>



                        </div>
                        <DialogFooter grid={false}>
                          <form onSubmit={(event) => handleConnect(provider_data.key, event)} className="w-full flex gap-2">
                            <div className="relative flex-1">
                              <Input type="password" placeholder="Paste in your api key here..." value={connectApiKey} onChange={(event) => setConnectApiKey(event.target.value)} className="w-full bg-background pl-9" disabled={connectLoading} />
                              <div className="absolute top-0 left-0 h-full z-2 p-2.5 flex items-center justify-center text-muted-foreground">
                                <ClipboardListIcon size={18} />
                              </div>
                            </div>
                            <Button type="submit" className="w-25" loading={connectLoading} disabled={!connectApiKey || connectLoading}>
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

    </div >
  )
}
