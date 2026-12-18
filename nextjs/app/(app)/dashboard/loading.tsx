import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="content-max mx-auto">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>

      <div className="mt-3 h-15">
        <Skeleton className="h-full w-64" />
      </div>

      <div className="mt-10 space-y-10">
        <div className="flex justify-between">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-5 w-20" />
        </div>
        <Skeleton className="h-40" />
      </div>

      <div className="mt-20 space-y-3 md:space-y-5">
        <div className="flex gap-5 items-start justify-between">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-8 w-24" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Skeleton className="h-64 aspect-[1.7/1]" />
          <Skeleton className="h-64 aspect-[1.7/1]" />
          <Skeleton className="h-64 aspect-[1.7/1]" />
        </div>
      </div>
    </div>
  );
}
