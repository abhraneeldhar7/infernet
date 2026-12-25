"use client";

import { useState } from "react";

import { useUserProvider } from "@/components/providers/user-provider";
import { useWorkspaceProvider } from "@/components/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import type { WorkspaceMemberDetails } from "@/lib/services/workspace";
import LeaveWorkspaceScreen from "./leave-workspace-screen";
import MembersScreen from "./members-screen";
import WorkspaceInfoScreen from "./workspace-info-screen";

type SettingsTab = "workspace-info" | "members" | "leave-workspace";

const TABS: { id: SettingsTab; label: string }[] = [
  { id: "workspace-info", label: "Workspace Info" },
  { id: "members", label: "Members" },
  { id: "leave-workspace", label: "Leave workspace" },
];

export default function WorkspaceSettingsView({
  members,
}: {
  members: WorkspaceMemberDetails[];
}) {
  const { activeWorkspace } = useWorkspaceProvider();
  const { user } = useUserProvider();
  const [activeTab, setActiveTab] = useState<SettingsTab>("workspace-info");

  if (!activeWorkspace || !user) {
    return null;
  }

  const currentRole = members.find(
    (member) => member.user.user_id === user.user_id,
  )?.role;
  const leaveDisabled =
    activeWorkspace.type === "personal" && currentRole === "owner";

  return (
    <div className="content-max mx-auto">
      <div className="flex gap-5">
        <div className="flex flex-1 flex-col gap-1">
          {TABS.map((tab) => (
            <Button
              key={tab.id}
              type="button"
              variant={activeTab === tab.id ? "secondary" : "ghost"}
              className="justify-start"
              disabled={tab.id === "leave-workspace" && leaveDisabled}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        <div className="flex-[2] min-w-0">
          {activeTab === "workspace-info" && (
            <WorkspaceInfoScreen
              workspace={activeWorkspace}
              currentRole={currentRole}
            />
          )}
          {activeTab === "members" && (
            <MembersScreen
              workspaceId={activeWorkspace.workspace_id}
              currentUserId={user.user_id}
              members={members}
            />
          )}
          {activeTab === "leave-workspace" && (
            <LeaveWorkspaceScreen workspaceId={activeWorkspace.workspace_id} />
          )}
        </div>

        <div className="flex-1" />
      </div>
    </div>
  );
}
