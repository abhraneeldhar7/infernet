"use client";

import Image from "next/image";
import { ArrowRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { providerLogos, type ProviderLogoKey } from "@/lib/providers-catalog";
import type { UsageLog, UserProvider } from "@/lib/schema";
import { cn, timeAgo } from "@/lib/utils";

const MAX_BARS = 120;

type RecentRequestsProps = {
  logs: UsageLog[];
  providers: UserProvider[];
};

function UsageBar({ status }: { status?: UsageLog["status"] }) {
  const color = !status ? "bg-muted" : status === "ok" ? "bg-[#51a670]" : "bg-[red]";
  return <div className={cn("h-10 w-2 shrink-0 rounded-[3px]", color)} />;
}

function RecentRequestRow({ log, provider }: { log: UsageLog; provider?: UserProvider }) {
  const logo = provider ? providerLogos[provider.provider_key as ProviderLogoKey] : undefined;

  return (
    <div className="flex items-center gap-3 text-sm">
      {logo ? (
        <Image
          src={logo.src}
          alt={provider?.provider_key ?? ""}
          width={20}
          height={20}
          className={cn(
            "size-5 object-contain shrink-0",
            logo.light_invert && "invert dark:invert-0",
            logo.dark_invert && "invert-0 dark:invert",
          )}
        />
      ) : (
        <div className="size-5 rounded bg-muted shrink-0" />
      )}
      <span className="truncate font-medium text-foreground">{log.model_id}</span>
      <span className="truncate text-muted-foreground">{provider?.name ?? provider?.provider_key ?? "Unknown"}</span>
      <span className="ml-auto whitespace-nowrap text-muted-foreground">{timeAgo(log.created_at)}</span>
    </div>
  );
}

export default function RecentRequests({ logs, providers }: RecentRequestsProps) {
  const providerById = new Map(providers.map((provider) => [provider.provider_id, provider]));
  const recentDesc = [...logs]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const recentLogs = recentDesc.slice(0, 3);

  return (
    <div className="flex flex-col gap-3">
      <Label>Recent requests</Label>
      <div className="flex flex-col gap-2">
        <div className="flex justify-end gap-[3px] overflow-hidden">
          {Array.from({ length: MAX_BARS }).map((_, index) => {
            const log = recentDesc[MAX_BARS - 1 - index];
            return <UsageBar key={index} status={log?.status} />;
          })}
        </div>
        <div className="flex flex-col gap-2">
          {recentLogs.map((log) => (
            <RecentRequestRow key={log.usage_id} log={log} provider={providerById.get(log.provider_id)} />
          ))}
        </div>
      </div>
      <div className="flex justify-end">
        <Button variant="ghost" className="w-fit justify-end" size="sm">Show all <ArrowRightIcon /></Button>
      </div>
    </div>
  );
}
