"use client";

import { Button } from "@/components/ui/button";
import { ProviderLogo } from "@/components/ui/provider-logo";
import { XIcon } from "lucide-react";

import type { ProviderInfo, UserProviderDetails } from "@/lib/services/provider";

type ProviderEmptyStateProps = {
  availableProviders: UserProviderDetails[];
  catalogue: ProviderInfo[];
  onDismiss: () => void;
};

export default function ProviderEmptyState({
  availableProviders,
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
          <span className="font-bold">{availableProviders.length}</span>{" "}
          provider{availableProviders.length > 1 && "s"} connected to infernet.
        </p>

        <div className="flex gap-4 mt-5 items-center flex-wrap">
          {catalogue.map(({ provider_data }) => {
            const linked = availableProviders.some(
              (p) => p.provider_key === provider_data.key,
            );

            if (!linked)
              return (
                <ProviderLogo
                  key={provider_data.key}
                  providerKey={provider_data.key}
                  size="sm"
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
