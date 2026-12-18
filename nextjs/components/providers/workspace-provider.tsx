"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { Workspace } from "@/lib/schema";
import { workspaceService } from "@/lib/services/workspace";

type WorkspaceProviderContext = {
  activeWorkspace: Workspace | null;
  workspaces: Workspace[];
  setActiveWorkspace: (workspaceId: string) => void;
};

const WorkspaceContext = createContext<WorkspaceProviderContext | null>(null);

export function WorkspaceProvider({
  initialActive,
  initialWorkspaces,
  children,
}: {
  initialActive: Workspace | null;
  initialWorkspaces: Workspace[];
  children: ReactNode;
}) {
  const [activeWorkspace, setActiveWorkspaceState] = useState<Workspace | null>(initialActive);
  const [workspaces, setWorkspacesState] = useState<Workspace[]>(initialWorkspaces);

  const setActiveWorkspace = (workspaceId: string) => {
    const workspace = workspaces.find((w) => w.workspace_id === workspaceId);
    if (workspace) {
      setActiveWorkspaceState(workspace);
    }
    void workspaceService.setActive(workspaceId).catch((err) => {
      console.error(err);
    });
  };

  return (
    <WorkspaceContext.Provider value={{ activeWorkspace, workspaces, setActiveWorkspace }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspaceProvider() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspaceProvider must be used within a WorkspaceProvider");
  }
  return ctx;
}
