"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowRightIcon } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { InboxItem, User } from "@/lib/schema";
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
  const initials = user?.name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="flex items-center gap-3 text-sm">
      {item.scope === "user" ? (
        <Avatar size="sm">
          {user?.avatar_url && <AvatarImage src={user.avatar_url} alt={user.name} />}
          <AvatarFallback>{initials || ""}</AvatarFallback>
        </Avatar>
      ) : (
        <Image
          src={workspaceLogoUrl ?? `/api/workspace-logo/${item.workspace_id}`}
          alt=""
          width={24}
          height={24}
          unoptimized
          className="size-6 shrink-0 rounded-sm object-cover"
        />
      )}
      <span className="truncate font-medium text-foreground">{item.title}</span>
      <span className="ml-auto whitespace-nowrap text-muted-foreground">{timeAgo(item.created_at)}</span>
    </div>
  );
}

export default function RecentInbox({ items, user, workspaceLogoUrl }: RecentInboxProps) {
  const recentItems = [...items]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 4);

  return (
    <div className="flex flex-col gap-3">
      <Label>Recent inbox</Label>
      <div className="flex flex-col gap-2">
        {recentItems.map((item) => (
          <RecentInboxRow
            key={item.inbox_id}
            item={item}
            user={user}
            workspaceLogoUrl={workspaceLogoUrl}
          />
        ))}
      </div>
      <div className="flex justify-end">
        <Link href="/dashboard/inbox">
          <Button variant="ghost" className="w-fit justify-end" size="sm">Show all <ArrowRightIcon /></Button>
        </Link>
      </div>
    </div>
  );
}
