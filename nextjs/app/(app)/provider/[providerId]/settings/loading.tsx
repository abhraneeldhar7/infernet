import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function ProviderSettingsLoading() {
  return (
    <div className="content-max mx-auto w-full space-y-8 flex flex-col gap-2 pt-5">
      <div className="flex">
        <div className="flex-1">
          <p className="font-medium">Logo</p>
          <p className="text-muted-foreground">Provider logo for this account</p>
        </div>
        <Skeleton className="size-12 rounded-xs" />
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Name</p>
          <p className="text-muted-foreground">Display name for this provider account.</p>
        </div>
        <Skeleton className="h-9 w-full md:w-60 rounded-xs" />
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">API key</p>
          <p className="text-muted-foreground">Replace the api key used for this provider account.</p>
        </div>
        <Button type="button" variant="secondary" disabled>
          Change API key
        </Button>
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Delete provider</p>
          <p className="text-muted-foreground">Deletes your provider account and disconnects its api key.</p>
        </div>
        <Button type="button" variant="destructive" disabled>
          Delete provider
        </Button>
      </div>
    </div>
  );
}
