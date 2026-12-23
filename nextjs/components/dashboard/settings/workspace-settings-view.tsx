"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { Workspace, WorkspaceMemberDetails } from "@/lib/schema";
import LeaveWorkspaceScreen from "./leave-workspace-screen";
import MembersScreen from "./members-screen";
import WorkspaceInfoScreen from "./workspace-info-screen";

type SettingsTab = "workspace-info" | "members" | "leave-workspace";

const TABS: { id: SettingsTab; label: string }[] = [
  { id: "workspace-info", label: "Workspace Info" },
  { id: "members", label: "Members" },
  { id: "leave-workspace", label: "Leave workspace" },
];

type WorkspaceSettingsViewProps = {
  initialWorkspace: Workspace;
  initialMembers: WorkspaceMemberDetails[];
  currentUserId: string;
};

export default function WorkspaceSettingsView({
  initialWorkspace,
  initialMembers,
  currentUserId,
}: WorkspaceSettingsViewProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>("workspace-info");

  const currentRole = initialMembers.find((member) => member.user.user_id === currentUserId)?.role;
  const leaveDisabled =
    initialWorkspace.type === "personal" && currentRole === "owner";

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
              workspace={initialWorkspace}
              currentRole={currentRole}
            />
          )}
          {activeTab === "members" && (
            <MembersScreen
              workspaceId={initialWorkspace.workspace_id}
              initialMembers={initialMembers}
              currentUserId={currentUserId}
            />
          )}
          {activeTab === "leave-workspace" && (
            <LeaveWorkspaceScreen workspaceId={initialWorkspace.workspace_id} />
          )}
        </div>

        <div className="flex-1" />
      </div>
    </div>
  );
}
