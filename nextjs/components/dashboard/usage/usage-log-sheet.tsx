"use client";

import { format } from "date-fns";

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
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Model } from "@/lib/entity";
import type { UsageLogDetails } from "@/lib/services/usage";
import { usageCostLines } from "@/lib/usage/cost";
import { timeAgo } from "@/lib/utils";
import { UsageStatusPill } from "./usage-logs";

function formatUsd(value: number): string {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 6,
  });
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="truncate text-right">{value}</span>
    </div>
  );
}

type UsageLogSheetProps = {
  log: UsageLogDetails | null;
  model: Model | null;
  onClose: () => void;
};

export default function UsageLogSheet({ log, model, onClose }: UsageLogSheetProps) {
  const modelName = model?.display_name ?? log?.model_name ?? log?.model_id ?? "";
  const providerLabel = log ? (log.provider_name || log.provider_key) : "";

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

              {model ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Usage</TableHead>
                      <TableHead className="text-right">Count</TableHead>
                      <TableHead className="text-right">Cost</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {usageCostLines(model, log)
                      .filter((line) => line.units > 0 || line.cost > 0)
                      .map((line) => (
                        <TableRow key={line.label}>
                          <TableCell>{line.label}</TableCell>
                          <TableCell className="text-right">
                            {line.units.toLocaleString("en-US")}
                          </TableCell>
                          <TableCell className="text-right">{formatUsd(line.cost)}</TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell>Total</TableCell>
                      <TableCell className="text-right">
                        {log.total_tokens.toLocaleString("en-US")}
                      </TableCell>
                      <TableCell className="text-right">{formatUsd(log.cost_usd)}</TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              ) : (
                <p className="text-muted-foreground">Pricing unavailable for this model.</p>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
