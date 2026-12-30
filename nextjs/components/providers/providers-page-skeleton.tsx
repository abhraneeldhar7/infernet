import { TriangleIcon } from "lucide-react";

import CellUsageChart from "@/components/usage/cell-usage-chart";
import ScreenTitle from "@/components/shared/screen-title";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

function ConnectedProviderRowSkeleton() {
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-5 w-fit">
          <Skeleton className="w-6 h-6" />
          <Skeleton className="w-12 h-5" />
        </div>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1 md:gap-2">
          <Skeleton className="w-6 h-6 rounded-[50%]" />
          <Skeleton className="w-12 h-5" />
        </div>
      </TableCell>
      <TableCell>
        <CellUsageChart data={[0]} />
      </TableCell>
      <TableCell className="text-muted-foreground text-right">
        <Skeleton className="w-8 h-5" />
      </TableCell>
    </TableRow>
  );
}

function AvailableProviderRowSkeleton() {
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-3">
          <Skeleton className="w-6 h-6" />
          <Skeleton className="w-12 h-5" />
        </div>
      </TableCell>
      <TableCell className="text-sm">
        <div className="flex flex-col gap-1.5">
          <span>
            <Skeleton className="w-10 h-4" />
          </span>
          <span>
            <Skeleton className="w-10 h-4" />
          </span>
        </div>
      </TableCell>
      <TableCell className="text-right">
        <Button size="sm" disabled>
          Connect
        </Button>
      </TableCell>
    </TableRow>
  );
}

export function ConnectedProvidersSkeleton() {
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
        <ConnectedProviderRowSkeleton />
        <ConnectedProviderRowSkeleton />
        <ConnectedProviderRowSkeleton />
      </TableBody>
    </Table>
  );
}

export function AvailableProvidersSkeleton() {
  return (
    <>
      <div className="w-full gap-2 flex items-center">
        <div className="border-t w-6" />
        <Button size="sm" variant="ghost" className="w-26 justify-center">
          Show less <TriangleIcon className="size-2" fill="var(--foreground)" />
        </Button>
        <div className="border-t w-full" />
      </div>

      <ScreenTitle
        title="Available Providers"
        description="Connect your provider accounts to power your apps. All api keys are encrypted and we don't store prompt/response."
      />

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-50">Provider</TableHead>
            <TableHead className="w-50">Models</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          <AvailableProviderRowSkeleton />
          <AvailableProviderRowSkeleton />
          <AvailableProviderRowSkeleton />
          <AvailableProviderRowSkeleton />
          <AvailableProviderRowSkeleton />
          <AvailableProviderRowSkeleton />
        </TableBody>
      </Table>
    </>
  );
}

export function ProvidersPageSkeleton() {
  return (
    <div className="content-max mx-auto space-y-10 pt-10">
      <ScreenTitle
        title="Connected"
        description="All your current usage is fed by these connected providers."
      />
      <ConnectedProvidersSkeleton />
      <AvailableProvidersSkeleton />
    </div>
  );
}
