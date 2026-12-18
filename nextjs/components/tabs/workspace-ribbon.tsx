"use client";

import { useUserProvider } from "@/components/providers/user-provider";
import { useWorkspaceProvider } from "@/components/providers/workspace-provider";
import WorkspaceRibbonView from "./workspace-ribbon-view";

export default function WorkspaceRibbon() {
  const { user } = useUserProvider();
  const { activeWorkspace, workspaces } = useWorkspaceProvider();

  return (
    <WorkspaceRibbonView
      user={user}
      activeWorkspace={activeWorkspace}
      workspaces={workspaces}
    />
  );
}
