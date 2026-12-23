"use client";

import Image from "next/image";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { providerLogos, type ProviderLogoKey } from "@/lib/providers-catalog";
import type { Model, UsageLog, User, UserProvider } from "@/lib/schema";
import type { ProviderInfo } from "@/lib/services/provider";
import { cn, formatNumber, timeAgo } from "@/lib/utils";

export function UsageStatusPill({ log }: { log: UsageLog }) {
  const tone =
    log.status === "ok"
      ? "bg-[#51a670]/15 text-[#3f8a5c]"
      : log.status === "limit_blocked" || log.http_status === 429
        ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
        : "bg-red-500/15 text-red-700 dark:text-red-400";
  const label =
    log.status === "ok" || log.status === "error"
      ? (log.http_status ?? log.status)
      : log.status.replace("_", " ");

  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 font-medium", tone)}>
      {label}
    </span>
  );
}

type UsageLogsProps = {
  logs: UsageLog[];
  providers: UserProvider[];
  catalogue: ProviderInfo[];
  owners: Record<string, User | null>;
  models: Record<string, Model | null>;
  onOpen: (log: UsageLog) => void;
};

export default function UsageLogs({
  logs,
  providers,
  catalogue,
  owners,
  models,
  onOpen,
}: UsageLogsProps) {
  const providerById = new Map(providers.map((provider) => [provider.provider_id, provider]));

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Status</TableHead>
          <TableHead>Provider</TableHead>
          <TableHead>Model</TableHead>
          <TableHead className="text-right">Tokens</TableHead>
          <TableHead className="text-right">Time</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {logs.map((log) => {
          const provider = providerById.get(log.provider_id);
          const logo = provider
            ? providerLogos[provider.provider_key as ProviderLogoKey]
            : undefined;
          const providerLabel = provider
            ? (catalogue.find(({ provider_data }) => provider_data.key === provider.provider_key)
                ?.provider_data.label ?? provider.name)
            : "Unknown";
          const owner = provider ? owners[provider.owner_id] : null;
          const initials = owner?.name
            .split(" ")
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? "")
            .join("");
          const modelName = models[`${log.provider_id}|${log.model_id}`]?.display_name;

          return (
            <TableRow
              key={log.usage_id}
              className="cursor-pointer"
              onClick={() => onOpen(log)}
            >
              <TableCell>
                <UsageStatusPill log={log} />
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  {logo && (
                    <Image
                      src={logo.src}
                      alt={provider?.provider_key ?? ""}
                      width={16}
                      height={16}
                      className="size-4 shrink-0 object-contain"
                    />
                  )}
                  <span className="truncate">{providerLabel}</span>
                </div>
                {owner && (
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <Avatar size="sm">
                      {owner.avatar_url && <AvatarImage src={owner.avatar_url} alt={owner.name} />}
                      <AvatarFallback>{initials}</AvatarFallback>
                    </Avatar>
                    <span className="truncate">{owner.name}</span>
                  </div>
                )}
              </TableCell>
              <TableCell>{modelName ?? log.model_id}</TableCell>
              <TableCell className="text-right">{formatNumber(log.total_tokens)}</TableCell>
              <TableCell className="text-right text-muted-foreground">
                {timeAgo(log.created_at)}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
