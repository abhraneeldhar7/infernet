"use client";

import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";

import { useDashboard } from "@/components/context/dashboard-provider";
import EmptyState from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { UserAvatar } from "@/components/ui/user-avatar";
import { WorkspaceLogo } from "@/components/ui/workspace-logo";
import type { InboxItem } from "@/lib/entity";
import { timeAgo } from "@/lib/utils";

type RecentInboxProps = {
  items: InboxItem[];
};

function RecentInboxRow({ item }: { item: InboxItem }) {
  const { currentUser, activeWorkspace } = useDashboard();
  const user = currentUser?.user ?? null;
  const workspaceId = item.workspace_id ?? activeWorkspace?.workspace_id ?? "";

  return (
    <Link href={`/dashboard/inbox?openId=${item.inbox_id}`} className="flex items-center gap-3 text-sm transition-all hover:bg-muted p-2 pr-2.5 rounded-sm cursor-pointer duration-fast">
      {item.scope === "user" ? (
        <UserAvatar user={user} size="sm" loading={!user} />
      ) : (
        <WorkspaceLogo
          workspaceId={workspaceId}
          logoUrl={activeWorkspace?.logo_url ?? null}
          size="sm"
          loading={!workspaceId}
        />
      )}
      <span className="truncate max-w-60 text-foreground">{item.title}</span>
      <span className="ml-auto whitespace-nowrap text-muted-foreground">{timeAgo(item.created_at)}</span>
    </Link>
  );
}

export default function RecentInbox({ items }: RecentInboxProps) {
  const recentItems = [...items]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 4);

  return (
    <div className="flex flex-col gap-3">
      <div className="w-full flex justify-between items-start">
        <Label>Inbox</Label>
        <Link href="/dashboard/inbox">
          <Button variant="secondary" className="w-fit justify-end" size="sm">Show all <ArrowRightIcon /></Button>
        </Link>
      </div>
      <div className="flex flex-col gap-1 mt-auto">
        {recentItems.length === 0 ? (
          <EmptyState className="h-full" msg="No messages yet." />
        ) : (
          recentItems.map((item) => (
            <RecentInboxRow key={item.inbox_id} item={item} />
          ))
        )}
      </div>
    </div>
  );
}
