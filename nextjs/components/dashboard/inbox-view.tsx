"use client";

import { useEffect, useState } from "react";
import { XIcon } from "lucide-react";

import MarkdownRender from "@/components/markdown-render/markdown-render";
import { Button } from "@/components/ui/button";
import type { InboxItem } from "@/lib/entity";
import { inboxService } from "@/lib/services/inbox";
import { cn, timeAgo } from "@/lib/utils";

type InboxViewProps = {
  workspaceId?: string;
  openId?: string;
  initialItems: InboxItem[];
  initialWorkspaceItems: InboxItem[];
};

const PAGE_SIZE = 20;

export default function InboxView({
  workspaceId,
  openId,
  initialItems,
  initialWorkspaceItems,
}: InboxViewProps) {
  const [scope, setScope] = useState<"user" | "workspace">("user");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<InboxItem[]>(initialItems);
  const [selectedInbox, setSelectedInbox] = useState<InboxItem | null>(null);

  const currentScopeItems =
    scope === "user" ? initialItems : initialWorkspaceItems;
  const hasMore = items.length === page * PAGE_SIZE;

  useEffect(() => {
    if (!openId || selectedInbox) return;
    const found = currentScopeItems.find((item) => item.inbox_id === openId);
    if (found) {
      setSelectedInbox(found);
      return;
    }
    void inboxService
      .list({ workspaceId, limit: page * PAGE_SIZE, offset: 0 })
      .then((result) => {
        const found = result[scope].find((item) => item.inbox_id === openId);
        if (found) setSelectedInbox(found);
      })
      .catch(() => {});
  }, [openId, selectedInbox, scope, page, workspaceId, currentScopeItems]);

  const selectScope = (nextScope: "user" | "workspace") => {
    setSelectedInbox(null);
    setScope(nextScope);
    setItems(nextScope === "user" ? initialItems : initialWorkspaceItems);
    setPage(1);
  };

  const openItem = (item: InboxItem) => {
    setSelectedInbox(item);
    if (!item.seen) {
      void inboxService.markSeen(item.inbox_id).catch(() => {});
    }
  };

  const closeItem = () => {
    setSelectedInbox(null);
  };

  const loadMore = async () => {
    const nextPage = page + 1;
    const result = await inboxService.list({
      workspaceId,
      limit: nextPage * PAGE_SIZE,
      offset: 0,
    });
    setItems(result[scope]);
    setPage(nextPage);
  };

  return (
    <div className="content-max mx-auto flex gap-6">
      <div
        className={cn(
          "max-w-[500px] w-full flex-col gap-3 md:flex md:flex-1",
          selectedInbox ? "hidden" : "flex",
        )}
      >
        <div className="rounded-sm border border-border/70 flex p-0.5 w-fit">
          <Button size="xs" variant={scope === "user" ? "secondary" : "ghost"} onClick={() => selectScope("user")}>
            Me
          </Button>
          <Button
            size="xs"
            variant={scope === "workspace" ? "secondary" : "ghost"}
            onClick={() => selectScope("workspace")}
          >
            Workspace
          </Button>
        </div>

        <div className="flex flex-col gap-1">
          {items.length === 0 && (
            <p className="text-sm text-muted-foreground py-4">No messages.</p>
          )}
          {items.map((item) => (
            <button
              key={item.inbox_id}
              type="button"
              onClick={() => openItem(item)}
              className={cn(
                "w-full text-left flex flex-col gap-1 rounded-sm px-3 py-2 hover:bg-muted",
                selectedInbox?.inbox_id === item.inbox_id && "bg-muted",
              )}
            >
              <span className="text-sm font-medium truncate">{item.title}</span>
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{item.kind === "alert" ? "Alert" : "Notification"}</span>
                <span>{timeAgo(item.created_at)}</span>
              </span>
            </button>
          ))}
        </div>

        {hasMore && (
          <Button size="sm" variant="ghost" className="w-fit" onClick={loadMore}>
            Load more
          </Button>
        )}
      </div>

      <div className={cn("flex-3 min-w-0", selectedInbox ? "block" : "hidden md:block")}>
        {selectedInbox && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <Button size="icon-sm" variant="ghost" className="md:hidden" onClick={closeItem}>
                <XIcon />
              </Button>
              <h1 className="text-lg font-medium">{selectedInbox.title}</h1>
            </div>
            <MarkdownRender content={selectedInbox.content} />
          </div>
        )}
      </div>
    </div>
  );
}
