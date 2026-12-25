import WorkspaceSettingsView from "@/components/dashboard/settings/workspace-settings-view";
import { bootstrapService } from "@/lib/services/bootstrap";
import { workspaceService } from "@/lib/services/workspace";

export default async function WorkspaceSettingsPage() {
  const { active_workspace } = await bootstrapService.get();
  const members = active_workspace
    ? await workspaceService.members(active_workspace.workspace_id)
    : [];

  return <WorkspaceSettingsView members={members} />;
}
