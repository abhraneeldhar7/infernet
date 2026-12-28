"use client";

import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { UserAvatar } from "@/components/ui/user-avatar";
import { WorkspaceLogo } from "@/components/ui/workspace-logo";
import type { InboxItem, User } from "@/lib/entity";
import { timeAgo } from "@/lib/utils";

type RecentInboxProps = {
  items: InboxItem[];
  user: User | null;
  workspaceLogoUrl: string | null;
};

function RecentInboxRow({
  item,
  user,
  workspaceLogoUrl,
}: {
  item: InboxItem;
  user: User | null;
  workspaceLogoUrl: string | null;
}) {
  return (
    <Link href={`/dashboard/inbox?openId=${item.inbox_id}`} className="flex items-center gap-3 text-sm transition-all hover:bg-muted p-2 pr-2.5 rounded-sm cursor-pointer duration-fast">
      {item.scope === "user" ? (
        <UserAvatar user={user} size="sm" />
      ) : (
        <WorkspaceLogo
          workspaceId={item.workspace_id ?? ""}
          logoUrl={workspaceLogoUrl}
          size="sm"
        />
      )}
      <span className="truncate max-w-60 text-foreground">{item.title}</span>
      <span className="ml-auto whitespace-nowrap text-muted-foreground">{timeAgo(item.created_at)}</span>
    </Link>
  );
}

export default function RecentInbox({ items, user, workspaceLogoUrl }: RecentInboxProps) {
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
        {recentItems.map((item) => (
          <RecentInboxRow
            key={item.inbox_id}
            item={item}
            user={user}
            workspaceLogoUrl={workspaceLogoUrl}
          />
        ))}
      </div>
    </div>
  );
}
