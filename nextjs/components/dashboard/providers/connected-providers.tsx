"use client";

import { format } from "date-fns";

import CellUsageChart from "@/components/dashboard/cell-usage-chart";
import { ProviderLogo } from "@/components/ui/provider-logo";
import { UserAvatar } from "@/components/ui/user-avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ProviderInfo, UserProviderDetails } from "@/lib/services/provider";
import type { UsageLogDetails } from "@/lib/services/usage";
import { usageRangeDates } from "@/lib/usage/range";
import { useRouter } from "next/navigation";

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

function buildUsageByProvider(logs: UsageLogDetails[], days: string[]): Map<string, number[]> {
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
  logs: UsageLogDetails[];
};

export default function ConnectedProviders({
  providers: connectedUserProviders,
  catalogue,
  logs,
}: ConnectedProvidersProps) {
  const { from, to } = usageRangeDates({ kind: "preset", range: "7d" });
  const router = useRouter();
  const usageDays = buildUsageDays(from, to);
  const usageByProvider = buildUsageByProvider(logs, usageDays);
  const emptyUsage = Array<number>(usageDays.length).fill(0);

  return (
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
            const owner = provider.owner;
            const usage = usageByProvider.get(provider.provider_id) ?? emptyUsage;

            return (
              <TableRow key={provider.provider_id} onClick={() => { router.push(`/provider/${provider.provider_id}`) }}>
                <TableCell>
                  <div className="flex items-center gap-5 w-fit">
                    <ProviderLogo providerKey={provider.provider_key} size="sm" />
                    <span className="truncate w-30">{providerInfo?.provider_data.label ?? provider.name}</span>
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
  );
}
