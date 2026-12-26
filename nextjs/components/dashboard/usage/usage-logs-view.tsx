"use client";

import { format } from "date-fns";

import { UsageLogsSkeleton } from "@/components/skeletons/usage-view-skeleton";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ProviderLogo } from "@/components/ui/provider-logo";
import { UserAvatar } from "@/components/ui/user-avatar";
import type { UsageLogDetails } from "@/lib/services/usage";
import { cn, formatNumber, timeAgo } from "@/lib/utils";

const UsageStatusPill = ({ log }: { log: UsageLogDetails }) => {
  const tone =
    log.status === "ok"
      ? "bg-[#51a670]/15 text-[#51a670]"
      : log.status === "limit_blocked" || log.http_status === 429
        ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
        : "bg-red-500/15 text-red-700 dark:text-red-400";
  const label =
    log.status === "ok" || log.status === "error"
      ? (log.http_status ?? log.status)
      : log.status.replace("_", " ");

  return (
    <span className={cn("text-xs inline-flex rounded-xs px-2 py-0.5 font-medium", tone)}>
      {label}
    </span>
  );
}

function formatUsd(value: number): string {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 6,
  });
}

type UsageLogItemProps = {
  log: UsageLogDetails;
  onOpen: (log: UsageLogDetails) => void;
};

function UsageLogItem({ log, onOpen }: UsageLogItemProps) {
  const providerLabel = log.provider_name || log.provider_key || "Unknown";
  const owner = log.provider_owner;
  const modelName = log.model_name ?? log.model_id;

  return (
    <TableRow
      className="cursor-pointer"
      onClick={() => onOpen(log)}
    >
      <TableCell>
        <UsageStatusPill log={log} />
      </TableCell>
      <TableCell><p className="truncate w-30">{log.card_name}</p></TableCell>
      <TableCell><p className="truncate w-50">{modelName}</p></TableCell>
      <TableCell>
        <div className="flex flex-col gap-1 w-30">
          <div className="flex items-center gap-2">
            <ProviderLogo providerKey={log.provider_key} className="size-4" />
            <span className="truncate">{providerLabel}</span>
          </div>
          {owner && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <UserAvatar user={owner} size="xs" />
              <span className="truncate">{owner.name}</span>
            </div>
          )}
        </div>
      </TableCell>
      <TableCell className="text-right">{formatNumber(log.total_tokens)}</TableCell>
      <TableCell className="text-right">{formatUsd(log.cost_usd)}</TableCell>
      <TableCell className="text-right text-muted-foreground">
        {log.latency_ms != null ? `${formatNumber(log.latency_ms)} ms` : "-"}
      </TableCell>
      <TableCell className="text-right text-muted-foreground">
        {timeAgo(log.created_at)}
      </TableCell>
    </TableRow>
  );
}

type UsageLogSheetProps = {
  log: UsageLogDetails | null;
  onClose: () => void;
};

function UsageLogSheet({ log, onClose }: UsageLogSheetProps) {
  const modelName = log?.model_name ?? log?.model_id ?? "";
  const providerLabel = log ? (log.provider_name || log.provider_key) : "";

  const DetailRow = ({ label, value }: { label: string; value: string }) => {
    return (
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">{label}</span>
        <span className="truncate text-right">{value}</span>
      </div>
    );
  }
  return (
    <Sheet open={!!log} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="sm:max-w-md">
        {log && (
          <>
            <SheetHeader>
              <SheetTitle>{modelName}</SheetTitle>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <UsageStatusPill log={log} />
                <span>{format(new Date(log.created_at), "MMM d, yyyy HH:mm")}</span>
                <span>{timeAgo(log.created_at)}</span>
              </div>
            </SheetHeader>

            <div className="flex flex-col gap-6 overflow-y-auto px-4 pb-6 text-sm">
              <div className="flex flex-col gap-1.5">
                <DetailRow label="Provider" value={providerLabel} />
                <DetailRow label="Model" value={modelName} />
                <DetailRow label="Card" value={log.card_name} />
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

type UsageLogsViewProps = {
  logs: UsageLogDetails[];
  hasMore: boolean;
  loading: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  selectedLog: UsageLogDetails | null;
  onOpen: (log: UsageLogDetails) => void;
  onClose: () => void;
};

export default function UsageLogsView({
  logs,
  hasMore,
  loading,
  loadingMore,
  onLoadMore,
  selectedLog,
  onOpen,
  onClose,
}: UsageLogsViewProps) {

  return (
    <>
      {loading ? (
        <UsageLogsSkeleton />
      ) : (
        <>
          {logs.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground text-center">No usage in this range.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Status</TableHead>
                  <TableHead className="w-30">Card</TableHead>
                  <TableHead className="w-50">Model</TableHead>
                  <TableHead className="w-30">Provider</TableHead>
                  <TableHead className="text-right">Tokens</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                  <TableHead className="text-right">Latency</TableHead>
                  <TableHead className="text-right">Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <UsageLogItem key={log.usage_id} log={log} onOpen={onOpen} />
                ))}
              </TableBody>
            </Table>
          )}

          {hasMore && (
            <div className="flex justify-center">
              <Button
                size="sm"
                variant="ghost"
                loading={loadingMore}
                onClick={onLoadMore}
              >
                Load more
              </Button>
            </div>
          )}
        </>
      )}

      <UsageLogSheet log={selectedLog} onClose={onClose} />
    </>
  );
}
