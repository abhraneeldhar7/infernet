import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/ui/user-avatar";

export function UserSettingsSkeleton() {
  return (
    <div className="content-max mx-auto w-full space-y-8 flex flex-col gap-2 pt-5">
      <div className="flex">
        <div className="flex-1">
          <p className="font-medium">Profile picture</p>
          <p className="text-muted-foreground">Looks nice on dashboard :)</p>
        </div>
        <UserAvatar user={null} size="lg" loading />
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Name</p>
          <p className="text-muted-foreground">This is the name shown across the dashboard</p>
        </div>
        <Skeleton className="h-9 w-full md:w-60 rounded-xs" />
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Email</p>
          <p className="text-muted-foreground">Your account email address</p>
        </div>
        <Skeleton className="h-9 w-full md:w-60 rounded-xs" />
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Log out</p>
          <p className="text-muted-foreground">Sign out of your account on this device</p>
        </div>
        <Button type="button" variant="destructive" disabled>
          Log out
        </Button>
      </div>
    </div>
  );
}
