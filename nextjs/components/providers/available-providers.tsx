"use client";

import { useState } from "react";
import { TriangleIcon } from "lucide-react";

import ConnectProviderDialog from "@/components/providers/connect-provider-dialog";
import { useDashboard } from "@/components/context/dashboard-provider";
import { Button } from "@/components/ui/button";
import { ProviderLogo } from "@/components/ui/provider-logo";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ProviderInfo, UserProviderDetails } from "@/lib/services/provider";
import { cn } from "@/lib/utils";
import ScreenTitle from "@/components/shared/screen-title";

type AvailableProvidersProps = {
  workspaceId: string;
  providers: UserProviderDetails[];
  catalogue: ProviderInfo[];
};

export default function AvailableProviders({
  workspaceId,
  providers: connectedUserProviders,
  catalogue,
}: AvailableProvidersProps) {
  const { upsertProvider } = useDashboard();
  const [connectProvider, setConnectProvider] = useState<ProviderInfo | null>(null);
  const [connectOpen, setConnectOpen] = useState(false);
  const [showUnconnectedProviders, setShowUnconnectedProviders] = useState(true);

  const connectedKeys = new Set(connectedUserProviders.map((provider) => provider.provider_key));
  const unconnectedCatalogue = catalogue.filter(
    ({ provider_data }) => !connectedKeys.has(provider_data.key),
  );
  const connectedCatalogue = catalogue.filter(
    ({ provider_data }) => connectedKeys.has(provider_data.key),
  );

  const renderCatalogueRow = (provider: ProviderInfo, connected = false) => {
    const { provider_data, models_count } = provider;

    return (
      <TableRow key={provider_data.key}>
        <TableCell>
          <div className="flex items-center gap-3">
            <ProviderLogo providerKey={provider_data.key} size="sm" />
            <span className="truncate w-30">{provider_data.label}</span>
          </div>
        </TableCell>
        <TableCell className="text-sm">
          <div className="flex flex-col gap-1.5">
            <span>
              {models_count.free} <span className="opacity-80 ml-1">free models</span>
            </span>
            <span>
              {models_count.total} <span className="opacity-80 ml-1">total models</span>
            </span>
          </div>
        </TableCell>
        <TableCell className="text-right">
          <Button
            size="sm"
            variant={connected ? "secondary" : "default"}
            onClick={() => {
              setConnectProvider(provider);
              setConnectOpen(true);
            }}
          >
            {connected ? "Add again" : "Connect"}
          </Button>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <>
      <div className="w-full gap-2 flex items-center">
        <div className="border-t w-6" />
        <Button size="sm" variant="ghost" className="w-26 justify-center" onClick={() => setShowUnconnectedProviders(!showUnconnectedProviders)}>Show {showUnconnectedProviders ? "less" : "more"} <TriangleIcon className={cn("size-2 opacity-50 transition-all duration-slow ease-out", showUnconnectedProviders ? "rotate-0" : "rotate-[180deg]")} fill="var(--foreground)" /> </Button>
        <div className="border-t w-full" />
      </div>

      {showUnconnectedProviders &&
        <>
          <ScreenTitle title="Available Providers" description="Connect your provider accounts to power your apps. All api keys are encrypted and we don't store prompt/response." />

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-50">Provider</TableHead>
                <TableHead className="w-50">Models</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {unconnectedCatalogue.map((provider) => renderCatalogueRow(provider))}

              {connectedCatalogue.map((provider) => renderCatalogueRow(provider, true))}
            </TableBody>
          </Table>
        </>
      }

      {connectProvider && (
        <ConnectProviderDialog
          activeWorkspaceId={workspaceId}
          provider={connectProvider}
          open={connectOpen}
          onOpenChange={setConnectOpen}
          onConnected={upsertProvider}
        />
      )}
    </>
  );
}
