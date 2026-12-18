"use client"
import { UsageChart } from "@/components/shared/usage-chart";
import UsageMetricToggle from "@/components/shared/usage-metric-toggle";
import UsageRangeSelector from "@/components/shared/usage-range-selector";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="content-max mx-auto">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Skeleton className="border rounded-xs bg-muted/50 flex-1 h-[104px] md:h-[78px]" />
        <Skeleton className="border rounded-xs bg-muted/50 flex-1 h-[104px] md:h-[78px]" />
        <Skeleton className="border rounded-xs bg-muted/50 flex-1 h-[104px] md:h-[78px]" />
        <Skeleton className="border rounded-xs bg-muted/50 flex-1 h-[104px] md:h-[78px]" />
      </div>

      <div className="mt-3 h-15">
        <UsageRangeSelector value={{ kind: "preset", range: "today" }} onChange={() => { }} />
      </div>

      <div className="mt-10 space-y-10">
        <div className="flex justify-between">
          <Label>Usage</Label>
          <UsageMetricToggle value={"tokens"} onChange={() => { }} />
        </div>
        <UsageChart logs={[]} metric={"tokens"} range={{ kind: "preset", range: "today" }} />
      </div>

      <div className="mt-20 space-y-3 md:space-y-5">
        <div className="flex gap-5 items-start justify-between"><Label>Cards</Label>
          <Button disabled>Create Card</Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Skeleton className="@container rounded-[12px] aspect-[1.7/1] bg-[#101010]" />
          <Skeleton className="@container rounded-[12px] aspect-[1.7/1] bg-[#101010]" />
          <Skeleton className="@container rounded-[12px] aspect-[1.7/1] bg-[#101010]" />
        </div>
      </div>
    </div>
  );
}
