"use client";

import { useState } from "react";
import Image from "next/image";
import { format } from "date-fns";
import { CopyIcon, TriangleIcon } from "lucide-react";

import CellUsageChart from "@/components/dashboard/cell-usage-chart";
import ConnectProviderDialog from "@/components/dashboard/providers/connect-provider-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { providerLogos, type ProviderLogoKey } from "@/lib/providers-catalog";
import type { ProviderInfo } from "@/lib/services/provider";
import { cn, formatNumber } from "@/lib/utils";
import type { UsageLog, User, UserProvider } from "@/lib/schema";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import DashboardScreenTitle from "../scree-title";

type ProvidersViewProps = {
  activeWorkspaceId: string;
  connectedUserProviders: UserProvider[];
  catalogue: ProviderInfo[];
  logs: UsageLog[];
  usageFrom: string;
  usageTo: string;
  owners: Record<string, User | null>;
};

function buildUsageDays(from: string, to: string): string[] {
  const cursor = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  if (Number.isNaN(cursor.getTime()) || Number.isNaN(end.getTime())) return [];

  const days: string[] = [];
  while (cursor.getTime() <= end.getTime()) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

function buildUsageByProvider(logs: UsageLog[], days: string[]): Map<string, number[]> {
  const dayIndex = new Map(days.map((day, index) => [day, index]));
  const usageByProvider = new Map<string, number[]>();

  for (const log of logs) {
    const date = new Date(log.created_at);
    if (Number.isNaN(date.getTime())) continue;

    const index = dayIndex.get(date.toISOString().slice(0, 10));
    if (index === undefined) continue;

    let series = usageByProvider.get(log.provider_id);
    if (!series) {
      series = Array<number>(days.length).fill(0);
      usageByProvider.set(log.provider_id, series);
    }
    series[index] += Number.isFinite(log.total_tokens) ? Math.max(0, log.total_tokens) : 0;
  }

  return usageByProvider;
}

export default function ProvidersView({
  activeWorkspaceId,
  connectedUserProviders: initialConnectedUserProviders,
  catalogue,
  logs,
  usageFrom,
  usageTo,
  owners,
}: ProvidersViewProps) {
  const [connectedUserProviders, setConnectedUserProviders] = useState(initialConnectedUserProviders);
  const [connectProvider, setConnectProvider] = useState<ProviderInfo | null>(null);
  const [connectOpen, setConnectOpen] = useState(false);

  const connectedKeys = new Set(connectedUserProviders.map((provider) => provider.provider_key));
  const unconnectedCatalogue = catalogue.filter(
    ({ provider_data }) => !connectedKeys.has(provider_data.key),
  );
  const connectedCatalogue = catalogue.filter(
    ({ provider_data }) => connectedKeys.has(provider_data.key),
  );
  const usageDays = buildUsageDays(usageFrom, usageTo);
  const usageByProvider = buildUsageByProvider(logs, usageDays);
  const emptyUsage = Array<number>(usageDays.length).fill(0);

  const [showUnconnectedProviders, setShowUnconnectedProviders] = useState(true)

  const renderCatalogueRow = (provider: ProviderInfo, connected = false) => {
    const { provider_data, models_count } = provider;
    const logo = providerLogos[provider_data.key as ProviderLogoKey];

    return (
      <TableRow key={provider_data.key}>
        <TableCell>
          <div className="flex items-center gap-3">
            <Image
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
    <div className="content-max mx-auto space-y-10 pt-10">

      <DashboardScreenTitle title="Connected" description="All your current usage is fed by these connected providers." />
      {/* <Input placeholder="Search providers..." className="w-50" /> */}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-50">Provider</TableHead>
            <TableHead className="w-50">Owner</TableHead>
            <TableHead>1w usage</TableHead>
            <TableHead className="text-right">Connected at</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {connectedUserProviders.map((provider) => {
            const providerInfo = catalogue.find(
              ({ provider_data }) => provider_data.key === provider.provider_key,
            );
            const logo = providerLogos[provider.provider_key as ProviderLogoKey];
            const owner = owners[provider.owner_id] ?? null;
            const usage = usageByProvider.get(provider.provider_id) ?? emptyUsage;

            return (
              <TableRow key={provider.provider_id} className="hover:bg-muted/60">
                <TableCell>
                  <div className="flex items-center gap-5 w-fit">
                    {logo && (
                      <Image
                        src={logo.src}
                        alt={provider.provider_key}
                        width={200}
                        height={200}
                        className={cn(
                          "size-6 object-contain",
                          logo.light_invert && "invert dark:invert-0",
                          logo.dark_invert && "invert-0 dark:invert",
                        )}
                      />
                    )}
                    <span className="truncate w-30">{providerInfo?.provider_data.label ?? provider.name}</span>
                  </div>
                </TableCell>
                <TableCell>
                  {owner ? (
                    <div className="flex items-center gap-1 md:gap-2">
                      <Avatar size="sm">
                        {owner.avatar_url && (
                          <AvatarImage src={owner.avatar_url} alt={owner.name} />
                        )}
                        <AvatarFallback>
                          {owner.name
                            .split(" ")
                            .slice(0, 2)
                            .map((part) => part[0]?.toUpperCase() ?? "")
                            .join("")}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate w-30">{owner.name}</span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground truncate w-30">Unknown</span>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3">
                    {/* <span>{formatNumber(totalTokens)}</span> */}
                    <CellUsageChart data={usage} />
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground text-right">
                  {format(new Date(provider.created_at), "MMM d, yyyy")}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      <div className="w-full gap-2 flex items-center">
        <div className="border-t w-6" />
        <Button size="sm" variant="ghost" className="w-26 justify-center" onClick={() => setShowUnconnectedProviders(!showUnconnectedProviders)}>Show {showUnconnectedProviders ? "less" : "more"} <TriangleIcon className={cn("size-2 opacity-50 transition-all duration-slow ease-out", showUnconnectedProviders ? "rotate-0" : "rotate-[180deg]")} fill="var(--foreground)" /> </Button>
        <div className="border-t w-full" />
      </div>

      {showUnconnectedProviders &&
        <>

          <DashboardScreenTitle title="Available Providers" description="Connect your provider accounts to power your apps. All api keys are encrypted and we don't store prompt/response." />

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

      <ConnectProviderDialog
        activeWorkspaceId={activeWorkspaceId}
        provider={connectProvider}
        open={connectOpen}
        onOpenChange={setConnectOpen}
        onConnected={(provider) => {
          setConnectedUserProviders((prev) => [...prev, provider]);
        }}
      />


    </div>
  );
}
