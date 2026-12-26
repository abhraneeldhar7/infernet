import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function InboxLoading() {
  const InboxRowSkeleton = () => {
    return (
      <div className="w-full flex gap-4 items-start justify-between p-1 pr-2 rounded-sm">
        <div className="flex items-start gap-4">
          <Skeleton className="size-10 rounded-sm border shadow-sm" />
          <Skeleton className="h-5 w-40" />
        </div>
        <Skeleton className="h-4 w-12" />
      </div>
    );
  };

  return (
    <div className="content-max mx-auto flex md:gap-10">
      <div className="w-full md:flex-1 md:flex md:flex-col gap-5 max-w-[500px] mx-auto">
        <div className="rounded-sm border border-border/70 flex p-1 w-fit">
          <Button size="sm" variant="secondary">Me</Button>
          <Button size="sm" variant="ghost">Workspace</Button>
        </div>
        <div className="flex flex-col gap-1">
          <InboxRowSkeleton />
          <InboxRowSkeleton />
          <InboxRowSkeleton />
          <InboxRowSkeleton />
          <InboxRowSkeleton />
          <InboxRowSkeleton />
          <InboxRowSkeleton />
          <InboxRowSkeleton />
        </div>
      </div>
      <div className="min-w-0 overflow-hidden mt-12 hidden md:block flex-0" />
    </div>
  );
}
