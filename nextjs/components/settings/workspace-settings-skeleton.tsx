import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/ui/user-avatar";
import { WorkspaceLogo } from "@/components/ui/workspace-logo";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function MemberRowSkeleton() {
  return (
    <TableRow>
      <TableCell>
        <div className="flex min-w-0 items-center gap-3">
          <UserAvatar user={null} loading />
          <div className="min-w-0 w-40 space-y-1">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
      </TableCell>
      <TableCell>
        <Skeleton className="h-5 w-12" />
      </TableCell>
      <TableCell>
        <Skeleton className="h-4 w-16 ml-auto" />
      </TableCell>
      <TableCell>
        <Skeleton className="size-8" />
      </TableCell>
    </TableRow>
  );
}

export function WorkspaceSettingsSkeleton() {
  return (
    <div className="content-max mx-auto w-full space-y-8 flex flex-col gap-2 pt-5">
      <div className="flex">
        <div className="flex-1">
          <p className="font-medium">Logo</p>
          <p className="text-muted-foreground">Looks nice on dashboard :)</p>
        </div>
        <WorkspaceLogo workspaceId="" logoUrl={null} size="lg" loading className="shadow-md" />
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Name</p>
          <p className="text-muted-foreground">Name your workspace as you can have upto 5 of them</p>
        </div>
        <Skeleton className="h-9 w-full md:w-60 rounded-xs" />
      </div>

      <div className="border-t w-full" />

      <div className="flex flex-col gap-4">
        <div className="flex md:flex-row flex-col gap-4">
          <div className="flex-1">
            <p className="font-medium">Members</p>
            <p className="text-muted-foreground">Manage who has access to this workspace.</p>
          </div>
          <Button type="button" disabled>
            Add member
          </Button>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-50">Member</TableHead>
              <TableHead className="w-20">Role</TableHead>
              <TableHead className="text-right">Joined</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            <MemberRowSkeleton />
            <MemberRowSkeleton />
            <MemberRowSkeleton />
          </TableBody>
        </Table>
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Leave workspace</p>
          <p className="text-muted-foreground">Leave this workspace and lose access to its providers, cards, usage logs.</p>
        </div>
        <Button type="button" variant="secondary" disabled>
          Leave workspace
        </Button>
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Burn my data</p>
          <p className="text-muted-foreground">Wipes out your providers, cards, usage logs, members without deleting the workspace</p>
        </div>
        <Button type="button" variant="secondary" disabled>
          Burn my data
        </Button>
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Delete workspace</p>
          <p className="text-muted-foreground">Deletes your workspace, providers, cards, usage logs, members.</p>
        </div>
        <Button type="button" variant="destructive" disabled>
          Delete workspace
        </Button>
      </div>
    </div>
  );
}
