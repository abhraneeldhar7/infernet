"use client";

import { useState } from "react";
import { XIcon } from "lucide-react";

import MarkdownRender from "@/components/markdown-render/markdown-render";
import { Button } from "@/components/ui/button";
import type { InboxItem, InboxScope } from "@/lib/schema";
import { inboxService } from "@/lib/services/inbox";
import { cn, timeAgo } from "@/lib/utils";

const PAGE_SIZE = 20;

type InboxViewProps = {
  activeWorkspaceId: string;
  initialUserItems: InboxItem[];
  initialWorkspaceItems: InboxItem[];
  initialScope: InboxScope;
  initialOpenedId: string | null;
};

export default function InboxView({
  activeWorkspaceId,
  initialUserItems,
  initialWorkspaceItems,
  initialScope,
  initialOpenedId,
}: InboxViewProps) {
  const [scope, setScope] = useState<InboxScope>(initialScope);
  const [openedId, setOpenedId] = useState<string | null>(initialOpenedId);
  const [items, setItems] = useState<Record<InboxScope, InboxItem[]>>({
    user: initialUserItems,
    workspace: initialWorkspaceItems,
  });
  const [offsets, setOffsets] = useState<Record<InboxScope, number>>({
    user: initialUserItems.length,
    workspace: initialWorkspaceItems.length,
  });
  const [hasMore, setHasMore] = useState<Record<InboxScope, boolean>>({
    user: initialUserItems.length === PAGE_SIZE,
    workspace: initialWorkspaceItems.length === PAGE_SIZE,
  });
  const [loading, setLoading] = useState(false);

  const currentItems = items[scope];
  const openedItem = currentItems.find((item) => item.inbox_id === openedId) ?? null;

  const syncUrl = (nextScope: InboxScope, nextOpenedId: string | null) => {
    const params = new URLSearchParams();
    params.set("scope", nextScope);
    if (nextOpenedId) params.set("id", nextOpenedId);
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  };

  const selectScope = (nextScope: InboxScope) => {
    setScope(nextScope);
    setOpenedId(null);
    syncUrl(nextScope, null);
  };

  const openItem = (item: InboxItem) => {
    setOpenedId(item.inbox_id);
    syncUrl(scope, item.inbox_id);
    if (!item.seen) {
      setItems((prev) => ({
        ...prev,
        [scope]: prev[scope].map((entry) =>
          entry.inbox_id === item.inbox_id ? { ...entry, seen: true } : entry,
        ),
      }));
      inboxService.markSeen(item.inbox_id).catch((error) => console.error(error));
    }
  };

  const closeItem = () => {
    setOpenedId(null);
    syncUrl(scope, null);
  };

  const loadMore = async () => {
    if (loading || !hasMore[scope]) return;
    setLoading(true);
    try {
      const nextItems = await inboxService.list({
        scope,
        workspaceId: scope === "workspace" ? activeWorkspaceId : undefined,
        limit: PAGE_SIZE,
        offset: offsets[scope],
      });
      setItems((prev) => ({ ...prev, [scope]: [...prev[scope], ...nextItems] }));
      setOffsets((prev) => ({ ...prev, [scope]: prev[scope] + nextItems.length }));
      setHasMore((prev) => ({ ...prev, [scope]: nextItems.length === PAGE_SIZE }));
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="content-max mx-auto flex gap-6">
      <div
        className={cn(
          "max-w-[500px] w-full flex-col gap-3 md:flex md:flex-1",
          openedId ? "hidden" : "flex",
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
          {currentItems.length === 0 && (
            <p className="text-sm text-muted-foreground py-4">No messages.</p>
          )}
          {currentItems.map((item) => (
            <button
              key={item.inbox_id}
              type="button"
              onClick={() => openItem(item)}
              className={cn(
                "w-full text-left flex flex-col gap-1 rounded-sm px-3 py-2 hover:bg-muted",
                openedId === item.inbox_id && "bg-muted",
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

        {hasMore[scope] && (
          <Button size="sm" variant="ghost" className="w-fit" onClick={loadMore} disabled={loading}>
            {loading ? "Loading..." : "Load more"}
          </Button>
        )}
      </div>

      <div className={cn("flex-3 min-w-0", openedId ? "block" : "hidden md:block")}>
        {openedItem && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <Button size="icon-sm" variant="ghost" className="md:hidden" onClick={closeItem}>
                <XIcon />
              </Button>
              <h1 className="text-lg font-medium">{openedItem.title}</h1>
            </div>
            <MarkdownRender content={openedItem.content} />
          </div>
        )}
      </div>
    </div>
  );
}
