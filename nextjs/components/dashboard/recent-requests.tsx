"use client";

import Image from "next/image";
import { ArrowRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { providerLogos, type ProviderLogoKey } from "@/lib/providers-catalog";
import type { UsageLog, UserProvider } from "@/lib/schema";
import { cn, timeAgo } from "@/lib/utils";
import Link from "next/link";

const MAX_BARS = 120;

type RecentRequestsProps = {
  logs: UsageLog[];
  providers: UserProvider[];
};

function UsageBar({ status }: { status?: UsageLog["status"] }) {
  const color = !status ? "bg-muted" : status === "ok" ? "bg-[#51a670]" : "bg-[red]";
  return <div className={cn("h-10 w-2 shrink-0 rounded-[2px] relative overflow-hidden", color)}>
    <div className="h-10 w-[150%] absolute top-[-50%] left-[50%] translate-x-[-50%] rounded-[50%] bg-[white] blur-[10px] z-2" />
  </div>;
}

function RecentRequestRow({ log, provider }: { log: UsageLog; provider?: UserProvider }) {
  const logo = provider ? providerLogos[provider.provider_key as ProviderLogoKey] : undefined;

  return (
    <Link href="/usage" className="flex items-center gap-3 text-sm transition-all hover:bg-muted px-2.5 py-2 rounded-sm cursor-pointer duration-fast">
      {logo ? (
        <Image
          src={logo.src}
          alt={provider?.provider_key ?? ""}
          width={20}
          height={20}
          className={cn(
            "size-6 object-contain shrink-0",
            logo.light_invert && "invert dark:invert-0",
            logo.dark_invert && "invert-0 dark:invert",
          )}
        />
      ) : (
        <div className="size-6 rounded bg-muted shrink-0" />
      )}
      <span className="truncate text-foreground">{log.model_id}</span>
      <span className="truncate text-muted-foreground">{provider?.name ?? provider?.provider_key ?? "Unknown"}</span>
      <span className="ml-auto whitespace-nowrap text-muted-foreground">{timeAgo(log.created_at)}</span>
    </Link>
  );
}

export default function RecentRequests({ logs, providers }: RecentRequestsProps) {
  const providerById = new Map(providers.map((provider) => [provider.provider_id, provider]));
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
      <div className="flex flex-col gap-5">
        <div className="flex justify-end gap-[3px] overflow-hidden">
          {Array.from({ length: MAX_BARS }).map((_, index) => {
            const log = recentDesc[MAX_BARS - 1 - index];
            return <UsageBar key={index} status={log?.status} />;
          })}
        </div>
        <div className="flex flex-col gap-1">
          {recentLogs.map((log) => (
            <RecentRequestRow key={log.usage_id} log={log} provider={providerById.get(log.provider_id)} />
          ))}
        </div>
      </div>
    </div>
  );
}
