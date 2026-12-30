"use client";

import { ArrowRightIcon } from "lucide-react";

import EmptyState from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ProviderLogo } from "@/components/ui/provider-logo";
import { providerCatalog, type ProviderCatalogKey } from "@/lib/providers-catalog";
import type { UsageLogDetails } from "@/lib/services/usage";
import { cn, timeAgo } from "@/lib/utils";
import Link from "next/link";

const MAX_BARS = 120;

type RecentRequestsProps = {
  logs: UsageLogDetails[];
};

function UsageBar({ status }: { status?: UsageLogDetails["status"] }) {
  const color = !status ? "bg-muted" : status === "ok" ? "bg-[#51a670]" : "bg-[red]";
  return <div className={cn("h-10 w-2 shrink-0 rounded-[2px] relative overflow-hidden", color)}>
    <div className="h-10 w-[150%] absolute bottom-[-50%] dark:bottom-[unset] dark:top-[-50%] left-[50%] translate-x-[-50%] rounded-[50%] bg-[black]/50 dark:bg-[white] blur-[10px] z-2" />
  </div>;
}

function RecentRequestRow({ log }: { log: UsageLogDetails }) {
  const logo = providerCatalog[log.provider_key as ProviderCatalogKey]?.image;
  const providerLabel = log.provider_name || log.provider_key || "Unknown";
  const modelLabel = log.model_name ?? log.model_id;

  return (
    <Link href={`/dashboard/usage?openId=${log.usage_id}`} className="flex items-center gap-3 text-sm transition-all hover:bg-muted px-2.5 py-2 rounded-sm cursor-pointer duration-fast">
      {logo ? (
        <ProviderLogo providerKey={log.provider_key} size="sm" />
      ) : (
        <div className="size-6 rounded bg-muted shrink-0" />
      )}
      <span className="truncate text-foreground">{modelLabel}</span>
      <span className="truncate text-muted-foreground">{providerLabel}</span>
      <span className="ml-auto whitespace-nowrap text-muted-foreground">{timeAgo(log.created_at)}</span>
    </Link>
  );
}

export default function RecentRequests({ logs }: RecentRequestsProps) {
  const recentDesc = [...logs]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const recentLogs = recentDesc.slice(0, 3);

  return (
    <div className="flex flex-col gap-5">
      <div className="w-full flex justify-between items-start">
        <Label>Recent Requests</Label>
        <Link href="/dashboard/usage">
          <Button variant="secondary" className="w-fit justify-end" size="sm">Show all <ArrowRightIcon /></Button>
        </Link>
      </div>
      {recentLogs.length === 0 ? (
        <EmptyState className="h-full" msg="No requests yet." />
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex justify-end gap-[3px] overflow-hidden">
            {Array.from({ length: MAX_BARS }).map((_, index) => {
              const log = recentDesc[MAX_BARS - 1 - index];
              return <UsageBar key={index} status={log?.status} />;
            })}
          </div>
          <div className="flex flex-col gap-1">
            {recentLogs.map((log) => (
              <RecentRequestRow key={log.usage_id} log={log} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
