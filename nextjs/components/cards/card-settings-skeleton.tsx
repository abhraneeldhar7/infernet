import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function CardSettingsSkeleton() {
  return (
    <div className="content-max mx-auto w-full space-y-8 flex flex-col gap-2 pt-5">
      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Card name</p>
          <p className="text-muted-foreground">Display name for this card.</p>
        </div>
        <Skeleton className="h-9 w-full md:w-60 rounded-xs" />
      </div>

      <div className="border-t w-full" />

      <Skeleton className="h-44 w-full rounded-sm" />

      <div className="border-t w-full" />

      <Skeleton className="h-24 w-full rounded-sm" />

      <div className="border-t w-full" />

      <Skeleton className="h-64 w-full rounded-sm" />

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Reset key</p>
          <p className="text-muted-foreground">Generate a new key. Your current key will stop working.</p>
        </div>
        <Button type="button" variant="secondary" disabled>
          Reset key
        </Button>
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Delete card</p>
          <p className="text-muted-foreground">Deletes your card and revokes its access key.</p>
        </div>
        <Button type="button" variant="destructive" disabled>
          Delete card
        </Button>
      </div>
    </div>
  );
}
