import { ArrowRightIcon } from "lucide-react";

import { UsageChartSkeleton, UsageRangeSkeleton } from "@/components/usage/usage-view-skeleton";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "cn";

function RecentRequestsRowSkeleton() {
  return (
    <div className="flex items-center gap-3 text-sm transition-all hover:bg-muted/40 px-2.5 py-2 rounded-sm cursor-pointer duration-fast">
      <Skeleton className="w-6 h-6" />
      <Skeleton className="h-5 w-20" />
      <Skeleton className="h-5 max-w-40 w-full" />
    </div>
  );
}

function UsageBarSkeleton({ className, delay }: { className?: string; delay: number }) {
  return (
    <div
      className={cn(
        "h-10 w-2 shrink-0 rounded-[2px] relative transition-all overflow-hidden animate-bounce",
        className,
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="h-10 w-[150%] absolute bottom-[-50%] dark:bottom-[unset] dark:top-[-50%] left-[50%] translate-x-[-50%] rounded-[50%] bg-[black]/50 dark:bg-[white] blur-[10px] z-2" />
    </div>
  );
}

function InboxRowSkeleton() {
  return (
    <div className="flex items-center gap-3 text-sm transition-all hover:bg-muted/40 p-2 pr-2.5 rounded-sm cursor-pointer duration-fast">
      <Skeleton className="w-6 h-6 rounded-[50%]" />
      <Skeleton className="h-5 max-w-50 w-full" />
    </div>
  );
}

function AccessCardSkeleton({ className }: { className?: string }) {
  return (
    <Skeleton
      className={cn(
        "@container rounded-[8px] md:rounded-[12px] aspect-[1.7/1] cursor-pointer select-none",
        className,
      )}
    />
  );
}

export function RecentRequestsSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="w-full flex justify-between items-start">
        <Label>Recent Requests</Label>
        <Button variant="secondary" className="w-fit justify-end" size="sm">
          Show all <ArrowRightIcon />
        </Button>
      </div>
      <div className="flex flex-col gap-5">
        <div className="flex justify-end gap-[3px] overflow-hidden">
          {Array.from({ length: 120 }, (_, index) => (
            <UsageBarSkeleton key={index} delay={(119 - index) * 100} />
          ))}
        </div>
        <div className="flex flex-col gap-1">
          <RecentRequestsRowSkeleton />
          <RecentRequestsRowSkeleton />
          <RecentRequestsRowSkeleton />
        </div>
      </div>
    </div>
  );
}

export function RecentInboxSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <div className="w-full flex justify-between items-start">
        <Label>Inbox</Label>
        <Button variant="secondary" className="w-fit justify-end" size="sm">
          Show all <ArrowRightIcon />
        </Button>
      </div>
      <div className="flex flex-col gap-1 mt-auto">
        <InboxRowSkeleton />
        <InboxRowSkeleton />
        <InboxRowSkeleton />
        <InboxRowSkeleton />
        <InboxRowSkeleton />
      </div>
    </div>
  );
}

export function CardsSectionSkeleton() {
  return (
    <div className="mt-20 space-y-3 md:space-y-5">
      <div className="flex gap-5 items-start justify-between">
        <Label>Cards</Label>
        <Button disabled>Create Card</Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <AccessCardSkeleton />
        <AccessCardSkeleton />
        <AccessCardSkeleton />
      </div>
    </div>
  );
}

export function DashboardOverviewSkeleton() {
  return (
    <div className="content-max mx-auto">
      <UsageRangeSkeleton />
      <UsageChartSkeleton />
      <div className="mt-20 grid md:grid-cols-2 grid-cols-1 gap-10">
        <RecentRequestsSkeleton />
        <RecentInboxSkeleton />
      </div>
      <CardsSectionSkeleton />
    </div>
  );
}
