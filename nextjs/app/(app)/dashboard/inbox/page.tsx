import { cache } from "react";
import { notFound } from "next/navigation";

import InboxView from "@/components/dashboard/inbox-view";
import { inboxService } from "@/lib/services/inbox";
import { workspaceService } from "@/lib/services/workspace";
import type { InboxScope } from "@/lib/schema";

const PAGE_SIZE = 20;

const getActiveWorkspace = cache(() => workspaceService.active());

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string; id?: string }>;
}) {
  const { active: activeWorkspace } = await getActiveWorkspace();
  if (!activeWorkspace) {
    notFound();
  }

  const params = await searchParams;
  const initialScope: InboxScope = params.scope === "workspace" ? "workspace" : "user";
  const initialOpenedId = params.id ?? null;

  const [userItems, workspaceItems] = await Promise.all([
    inboxService.list({ scope: "user", limit: PAGE_SIZE, offset: 0 }),
    inboxService.list({
      scope: "workspace",
      workspaceId: activeWorkspace.workspace_id,
      limit: PAGE_SIZE,
      offset: 0,
    }),
  ]);

  return (
    <InboxView
      activeWorkspaceId={activeWorkspace.workspace_id}
      initialUserItems={userItems}
      initialWorkspaceItems={workspaceItems}
      initialScope={initialScope}
      initialOpenedId={initialOpenedId}
    />
  );
}
