"use client";

import Image from "next/image";

import { UserAvatar } from "@/components/ui/user-avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { providerCatalog, type ProviderCatalogKey } from "@/lib/providers-catalog";
import type { UsageLogDetails } from "@/lib/services/usage";
import { cn, formatNumber, timeAgo } from "@/lib/utils";

export function UsageStatusPill({ log }: { log: UsageLogDetails }) {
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
  logs: UsageLogDetails[];
  onOpen: (log: UsageLogDetails) => void;
};

export default function UsageLogs({ logs, onOpen }: UsageLogsProps) {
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
          const logo = providerCatalog[log.provider_key as ProviderCatalogKey]?.image;
          const providerLabel = log.provider_name || log.provider_key || "Unknown";
          const owner = log.provider_owner;
          const modelName = log.model_name ?? log.model_id;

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
                      src={logo.url}
                      alt={log.provider_key}
                      width={16}
                      height={16}
                      className="size-4 shrink-0 object-contain"
                    />
                  )}
                  <span className="truncate">{providerLabel}</span>
                </div>
                {owner && (
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <UserAvatar user={owner} size="sm" />
                    <span className="truncate">{owner.name}</span>
                  </div>
                )}
              </TableCell>
              <TableCell>{modelName}</TableCell>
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
