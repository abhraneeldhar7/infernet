import InboxView from "@/components/dashboard/inbox-view";
import { bootstrapService } from "@/lib/services/bootstrap";
import { inboxService } from "@/lib/services/inbox";

const PAGE_SIZE = 20;

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ openId?: string }>;
}) {
  const params = await searchParams;
  const openId = params.openId ?? undefined;
  const { active_workspace } = await bootstrapService.get();
  const workspaceId = active_workspace?.workspace_id;
  const items = await inboxService.list({
    workspaceId,
    limit: PAGE_SIZE,
    offset: 0,
  });

  return (
    <InboxView
      workspaceId={workspaceId}
      openId={openId}
      initialItems={items.user}
      initialWorkspaceItems={items.workspace}
    />
  );
}
