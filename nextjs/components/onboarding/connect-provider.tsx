import Image from "next/image";

import { providerLogos, type ProviderLogoKey } from "@/lib/provider-logos";
import type { ProviderInfo } from "@/lib/services/provider";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "../ui/dialog";
import { Input } from "../ui/input";
import { ClipboardListIcon, XIcon } from "lucide-react";
import Link from "next/link";

type ConnectProviderProps = {
    providers: ProviderInfo[];
};

// const providerNames: Record<string, string> = {
//     openai: "OpenAI",
//     anthropic: "Anthropic",
//     google: "Google",
//     deepseek: "DeepSeek",
//     openrouter: "OpenRouter",
//     kimi: "Kimi",
//     vercel: "Vercel",
//     nvidia: "NVIDIA",
//     opencode: "OpenCode",
// };

export default function ConnectProvider({ providers }: ConnectProviderProps) {
    return (<div className="w-full flex flex-col gap-5">

        <div className="space-y-2">
            <h1 className="text-xl fadeInUp leading-none">
                Connect your providers
            </h1>
            <p className="text-sm text-foreground/80">Lorem ipsum dolor sit amet, consectetur adipisicing elit. At consequuntur sed iure minus vitae officia accusamus voluptatibus saepe aut nam?</p>
        </div>

        <div className="flex flex-col gap-1 w-full">
            {providers.map(({ provider_data, models_count }) => {
                const logo = providerLogos[provider_data.key as ProviderLogoKey];
                return (
                    <div
                        key={provider_data.key}
                        className="fadeInUp p-3 bg-muted/30 rounded-sm flex items-center justify-between"
                    >

                        <div className="flex flex-col gap-3">
                            <span className="text-[0.6em] text-foreground/50 font-semibold leading-none">{provider_data.label}</span>
                            <div className="flex gap-10">
                                {logo ?
                                    <Image
                                        src={logo.src}
                                        alt={provider_data.key}
                                        width={200}
                                        height={200}
                                        preload
                                        className={cn("size-8 object-contain", logo.invert && "invert")}
                                    /> :
                                    <div className="w-8" />
                                }
                                <div className="flex flex-col gap-2">
                                    <span className="text-sm leading-none">{models_count.free} <span className="opacity-80 ml-1">free models</span></span>
                                    <span className="text-sm leading-none">{models_count.total} <span className="opacity-80 ml-1">total models</span></span>
                                </div>
                            </div>
                        </div>

                        <div className="px-3">
                            {/* <Button variant="destructive" size="sm">
                                <XIcon />
                            </Button> */}
                            <Dialog>
                                <DialogTrigger>
                                    <Button size="sm">Connect</Button>
                                </DialogTrigger>
                                <DialogContent className="pt-17" showCloseButton>
                                    <DialogHeader>
                                        <DialogTitle>Connect your {provider_data.label} account</DialogTitle>
                                        <DialogDescription>Go to <Link href="" className="text-foreground/80  mx-1" target="_blank">Opencode Console</Link> for your key</DialogDescription>
                                    </DialogHeader>


                                    <div className="h-50 rounded-md w-full bg-muted/60">

                                    </div>
                                    <DialogFooter grid={false}>
                                        <form action="" className="w-full flex gap-2">
                                            <div className="relative flex-1">
                                                <Input type="password" placeholder="Paste in your api key here..." className="w-full bg-background pl-9" />
                                                <div className="absolute top-0 left-0 h-full z-2 p-2.5 flex items-center justify-center text-muted-foreground">
                                                    <ClipboardListIcon size={18} />
                                                </div>
                                            </div>
                                            <Button className="w-25">Connect</Button>
                                        </form>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        </div>

                    </div>
                );
            })}
        </div>

    </div>
    )
}
