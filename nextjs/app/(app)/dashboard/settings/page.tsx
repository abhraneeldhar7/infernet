import { cache } from "react";
import { notFound } from "next/navigation";

import WorkspaceSettingsView from "@/components/dashboard/settings/workspace-settings-view";
import { userService } from "@/lib/services/user";
import { workspaceService } from "@/lib/services/workspace";

const getActiveWorkspace = cache(() => workspaceService.active());
const getMembers = cache((workspaceId: string) => workspaceService.members(workspaceId));
const getCurrentUser = cache(() => userService.me());

export default async function WorkspaceSettingsPage() {
  const { active: activeWorkspace } = await getActiveWorkspace();
  if (!activeWorkspace) {
    notFound();
  }

  const [members, me] = await Promise.all([
    getMembers(activeWorkspace.workspace_id),
    getCurrentUser(),
  ]);

  return (
    <WorkspaceSettingsView
      initialWorkspace={activeWorkspace}
      initialMembers={members}
      currentUserId={me.user.user_id}
    />
  );
}
