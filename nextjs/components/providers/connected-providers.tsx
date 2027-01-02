"use client";

import { useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";

import CellUsageChart from "@/components/usage/cell-usage-chart";
import { useDashboard } from "@/components/context/dashboard-provider";
import EmptyState from "@/components/shared/empty-state";
import { ProviderLogo } from "@/components/ui/provider-logo";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { UserAvatar } from "@/components/ui/user-avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getErrorMessage } from "@/lib/errors";
import {
  providerService,
  type ProviderInfo,
  type UserProviderDetails,
} from "@/lib/services/provider";
import type { UsageLog } from "@/lib/entity";
import { usageRangeDates } from "@/lib/usage/range";
import { useRouter } from "next/navigation";
import Link from "next/link";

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

type ConnectedProvidersProps = {
  providers: UserProviderDetails[];
  catalogue: ProviderInfo[];
  logs?: UsageLog[];
  logsLoading?: boolean;
  switchLabel?: string;
  isEnabled?: (provider: UserProviderDetails) => boolean;
  onToggle?: (provider: UserProviderDetails, checked: boolean) => void | Promise<void>;
  pendingProviderIds?: string[];
  switchDisabled?: boolean;
  onClickInfo?: boolean;
};

export default function ConnectedProviders({
  providers: connectedUserProviders,
  catalogue,
  logs = [],
  logsLoading = false,
  switchLabel = "Enabled",
  isEnabled,
  onToggle,
  pendingProviderIds = [],
  switchDisabled = false,
  onClickInfo = true,
}: ConnectedProvidersProps) {
  const { upsertProvider, getUserById } = useDashboard();
  const { from, to } = usageRangeDates({ kind: "preset", range: "7d" });
  const router = useRouter();
  const usageDays = buildUsageDays(from, to);
  const usageByProvider = buildUsageByProvider(logs, usageDays);
  const emptyUsage = Array<number>(usageDays.length).fill(0);
  const [internalPendingIds, setInternalPendingIds] = useState<string[]>([]);

  const handleToggle = async (provider: UserProviderDetails, checked: boolean) => {
    if (onToggle) {
      await onToggle(provider, checked);
      return;
    }
    if (internalPendingIds.includes(provider.provider_id)) return;
    setInternalPendingIds((prev) => [...prev, provider.provider_id]);
    try {
      const updated = await providerService.update(provider.provider_id, {
        ...provider,
        status: checked ? "enabled" : "disabled",
      });
      upsertProvider(updated);
      toast.info(updated.status === "enabled" ? "Provider enabled" : "Provider disabled");
    } catch (caught) {
      toast.error(getErrorMessage(caught, "Failed to update provider"));
    } finally {
      setInternalPendingIds((prev) => prev.filter((id) => id !== provider.provider_id));
    }
  };

  if (connectedUserProviders.length === 0) {
    return <EmptyState msg="No providers connected." />;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-50">Provider</TableHead>
          <TableHead className="w-50">Models</TableHead>
          <TableHead className="w-50">Owner</TableHead>
          <TableHead>1w usage</TableHead>
          <TableHead className="text-right">Connected at</TableHead>
          <TableHead className="text-right">{switchLabel}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {connectedUserProviders.map((provider) => {
          const owner = getUserById(provider.owner_id);
          const usage = usageByProvider.get(provider.provider_id) ?? emptyUsage;
          const modelsCount = catalogue.find(
            ({ provider_data }) => provider_data.key === provider.provider_key,
          )?.models_count;
          const pending =
            pendingProviderIds.includes(provider.provider_id) ||
            internalPendingIds.includes(provider.provider_id);
          const checked = isEnabled
            ? isEnabled(provider)
            : provider.status === "enabled";

          return (
            <TableRow
              key={provider.provider_id}
              onClick={
                onClickInfo
                  ? () => {
                      router.push(`/provider/${provider.provider_id}`);
                    }
                  : undefined
              }
            >
              <TableCell>
                {onClickInfo ? (
                  <Link href={`/provider/${provider.provider_id}`} prefetch="prefetch" className="flex items-center gap-5 w-fit">
                    <ProviderLogo providerKey={provider.provider_key} size="sm" />
                    <span className="truncate w-30">{provider.name}</span>
                  </Link>
                ) : (
                  <div className="flex items-center gap-5 w-fit">
                    <ProviderLogo providerKey={provider.provider_key} size="sm" />
                    <span className="truncate w-30">{provider.name}</span>
                  </div>
                )}
              </TableCell>
              <TableCell className="text-sm">
                <div className="flex flex-col gap-1.5">
                  <span>
                    {modelsCount?.free ?? 0} <span className="opacity-80 ml-1">free models</span>
                  </span>
                  <span>
                    {modelsCount?.total ?? 0} <span className="opacity-80 ml-1">total models</span>
                  </span>
                </div>
              </TableCell>
              <TableCell>
                {owner ? (
                  <div className="flex items-center gap-1 md:gap-2">
                    <UserAvatar user={owner} size="sm" />
                    <span className="truncate w-30">{owner.name}</span>
                  </div>
                ) : (
                  <span className="text-muted-foreground truncate w-30">Unknown</span>
                )}
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-3">
                  <CellUsageChart data={logsLoading ? [0] : usage} />
                </div>
              </TableCell>
              <TableCell className="text-muted-foreground text-right">
                {format(new Date(provider.created_at), "MMM d, yyyy")}
              </TableCell>
              <TableCell
                className="text-right"
                onClick={(event) => {
                  event.stopPropagation();
                }}
              >
                <div className="flex justify-end">
                  {pending ? (
                    <Spinner size={16} />
                  ) : (
                    <Switch
                      checked={checked}
                      onCheckedChange={(next) => void handleToggle(provider, next)}
                      disabled={switchDisabled}
                    />
                  )}
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
