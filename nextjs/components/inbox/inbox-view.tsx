"use client";

import { useEffect, useState } from "react";
import { MailIcon, TriangleExclamationPointIcon, XIcon } from "lucide-react";

import MarkdownRender from "@/components/markdown/markdown-render";
import { Button } from "@/components/ui/button";
import type { InboxItem } from "@/lib/entity";
import { inboxService } from "@/lib/services/inbox";
import { cn, timeAgo } from "@/lib/utils";

type InboxViewProps = {
  workspaceId?: string;
  openId?: string;
  initialItems: InboxItem[];
};

const PAGE_SIZE = 20;

export default function InboxView({
  workspaceId,
  openId,
  initialItems,
}: InboxViewProps) {
  const initialSelected = openId
    ? (initialItems.find((item) => item.inbox_id === openId) ?? null)
    : null;
  const [scope, setScope] = useState<"user" | "workspace">(
    initialSelected?.scope ?? "user",
  );
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<InboxItem[]>(initialItems);
  const [selectedInbox, setSelectedInbox] = useState<InboxItem | null>(
    initialSelected,
  );

  const scopedItems = items.filter((item) => item.scope === scope);
  const hasMore = scopedItems.length === page * PAGE_SIZE;

  useEffect(() => {
    if (!openId) return;
    if (initialItems.some((item) => item.inbox_id === openId)) return;
    void inboxService
      .list({ workspaceId })
      .then((result) => {
        const userItem = result.user.find((item) => item.inbox_id === openId);
        if (userItem) {
          setScope("user");
          setSelectedInbox(userItem);
          return;
        }
        const workspaceItem = result.workspace.find(
          (item) => item.inbox_id === openId,
        );
        if (workspaceItem) {
          setScope("workspace");
          setSelectedInbox(workspaceItem);
        }
      })
      .catch(() => { });
  }, [openId, workspaceId, initialItems]);

  const selectScope = (nextScope: "user" | "workspace") => {
    setScope(nextScope);
    setPage(1);
  };

  const setOpenIdParam = (inboxId: string | null) => {
    const url = new URL(window.location.href);
    if (inboxId) {
      url.searchParams.set("openId", inboxId);
    } else {
      url.searchParams.delete("openId");
    }
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  };

  const openItem = (item: InboxItem) => {
    setSelectedInbox(item);
    setOpenIdParam(item.inbox_id);
    if (!item.seen) {
      void inboxService.markSeen(item.inbox_id).catch(() => { });
    }
  };

  const closeItem = () => {
    setSelectedInbox(null);
    setOpenIdParam(null);
  };

  const loadMore = async () => {
    const nextPage = page + 1;
    const result = await inboxService.list({
      workspaceId,
      limit: nextPage * PAGE_SIZE,
      offset: 0,
    });
    setItems([...result.user, ...result.workspace]);
    setPage(nextPage);
  };

  return (
    <div className="content-max mx-auto flex md:gap-10">
      <div
        className={cn(
          "w-full md:flex-1 flex flex-col gap-4",
          selectedInbox ? "max-w-[unset] hidden md:flex" : "max-w-[500px] mx-auto",
        )}
      >
        <div className="rounded-sm border border-border/70 flex p-1 w-fit">
          <Button size="sm" variant={scope === "user" ? "secondary" : "ghost"} onClick={() => selectScope("user")}>
            Me
          </Button>
          <Button
            size="sm"
            variant={scope === "workspace" ? "secondary" : "ghost"}
            onClick={() => selectScope("workspace")}
          >
            Workspace
          </Button>
        </div>

        <div className="flex flex-col gap-1">
          {scopedItems.length === 0 && (
            <p className="text-sm text-muted-foreground py-4">No messages.</p>
          )}
          {scopedItems.map((item) => (
            <button
              key={item.inbox_id}
              type="button"
              onClick={() => openItem(item)}
              className={cn(
                "w-full flex gap-4 items-start justify-between transition-all hover:bg-muted/60 p-1 pr-2 rounded-sm",
                selectedInbox?.inbox_id === item.inbox_id && "bg-muted/70",
              )}
            >
              <div className="flex items-start gap-4 min-w-0 flex-1">
                <div className="size-10 shrink-0 rounded-sm border shadow-sm flex items-center justify-center">
                  {item.kind == "alert" ? <TriangleExclamationPointIcon size={14} /> :
                    <MailIcon size={14} />
                  }
                </div>
                <div className="relative flex-1">
                  <p className="font-medium text-left truncate absolute left-0 right-0">{item.title}</p>
                </div>
              </div>

              <span className="text-sm text-muted-foreground shrink-0 whitespace-nowrap">{timeAgo(item.created_at)}</span>

            </button>
          ))}
        </div>

        {hasMore && (
          <Button size="sm" variant="ghost" className="w-fit" onClick={loadMore}>
            Load more
          </Button>
        )}
      </div>

      <div className={cn("min-w-0 overflow-hidden md:mt-12", selectedInbox ? "block flex-2 md:dark:bg-muted/20 md:bg-muted/70 md:p-4 md:rounded-md" : "hidden md:block flex-0")}>
        {selectedInbox && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-5 md:justify-between">

              <div className="flex gap-5 items-center justify-between md:justify-start w-full flex-1">
                <div className="relative flex-1 h-[1.4em]">
                  <p className="text-muted-foreground leading-none truncate absolute left-0 right-0">{selectedInbox.title}</p>
                </div>
              </div>
              <Button className="shrink-0" size="icon-sm" variant="secondary" onClick={closeItem}>
                <XIcon />
              </Button>
            </div>
            <MarkdownRender content={selectedInbox.content} />
          </div>
        )}
      </div>
    </div>
  );
}
