"use client";

import Image from "next/image";
import { Button } from "@/components/ui/button";
import { XIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { providerLogos, type ProviderLogoKey } from "@/lib/providers-catalog";
import type { ProviderInfo } from "@/lib/services/provider";
import type { UserProvider } from "@/lib/schema";

type ProviderEmptyStateProps = {
  availablePools: UserProvider[];
  catalogue: ProviderInfo[];
  onDismiss: () => void;
};

export default function ProviderEmptyState({
  availablePools,
  catalogue,
  onDismiss,
}: ProviderEmptyStateProps) {
  return (
    <div className="border rounded-sm mb-3 bg-muted overflow-hidden transition-all p-1 flex flex-col gap-1">
      <div className="md:flex justify-end hidden">
        <Button
          variant="secondary"
          className="bg-background hover:bg-background/50"
          size="icon-xs"
          onClick={onDismiss}
        >
          <XIcon />
        </Button>
      </div>
      <div className="space-y-2 bg-background p-3 md:p-4 rounded-sm">
        <h2 className="text-xl leading-none">Connect your providers</h2>
        <p>
          You currently have{" "}
          <span className="font-bold">{availablePools.length}</span>{" "}
          provider{availablePools.length > 1 && "s"} connected to infernet.
        </p>

        <div className="flex gap-4 mt-5 items-center flex-wrap">
          {catalogue.map(({ provider_data }) => {
            const logo = providerLogos[provider_data.key as ProviderLogoKey];
            const linked = availablePools.some(
              (p) => p.provider_key === provider_data.key,
            );

            if (!linked)
              return (
                <Image
                  key={provider_data.key}
                  src={logo.src}
                  alt={provider_data.key}
                  width={200}
                  height={200}
                  preload
                  className={cn(
                    "size-6 object-contain",
                    logo.light_invert && "invert dark:invert-0",
                    logo.dark_invert && "invert-0 dark:invert",
                  )}
                />
              );
          })}
          <div className="flex-1 flex justify-end">
            <Button>Connect</Button>
          </div>
        </div>
      </div>
      <div className="p-0.5 flex justify-end md:hidden">
        <Button
          variant="secondary"
          className="bg-background hover:bg-background/50"
          size="xs"
          onClick={onDismiss}
        >
          Hide
        </Button>
      </div>
    </div>
  );
}
