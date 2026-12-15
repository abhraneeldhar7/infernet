import Image from "next/image";

import { providerLogos, type ProviderLogoKey } from "@/lib/provider-logos";
import type { ProviderInfo } from "@/lib/services/provider";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";

type ConnectProviderProps = {
    providers: ProviderInfo[];
};

const providerNames: Record<string, string> = {
    openai: "OpenAI",
    anthropic: "Anthropic",
    google: "Google",
    deepseek: "DeepSeek",
    openrouter: "OpenRouter",
    kimi: "Kimi",
    vercel: "Vercel",
    nvidia: "NVIDIA",
    opencode: "OpenCode",
};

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
                const name = providerNames[provider_data.key] ?? provider_data.label;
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
                                        alt={name}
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
                            <Button size="sm">Connect</Button>
                        </div>

                    </div>
                );
            })}
        </div>

    </div>
    )
}
