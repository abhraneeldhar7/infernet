"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Workspace } from "@/lib/entity";
import { workspaceService } from "@/lib/services/workspace";

type WorkspaceProviderContext = {
  activeWorkspace: Workspace | null;
  availableWorkspaces: Workspace[];
  setActiveWorkspace: (workspaceId: string) => void;
  setWorkspaceData: (activeWorkspace: Workspace | null, availableWorkspaces: Workspace[]) => void;
};

const WorkspaceContext = createContext<WorkspaceProviderContext | null>(null);

export function WorkspaceProvider({
  initialActiveWorkspace,
  initialAvailableWorkspaces,
  children,
}: {
  initialActiveWorkspace: Workspace | null;
  initialAvailableWorkspaces: Workspace[];
  children: ReactNode;
}) {
  const router = useRouter();
  const [activeWorkspace, setActiveWorkspaceState] = useState<Workspace | null>(initialActiveWorkspace);
  const [availableWorkspaces, setAvailableWorkspacesState] = useState<Workspace[]>(initialAvailableWorkspaces);

  const setActiveWorkspace = (workspaceId: string) => {
    const workspace = availableWorkspaces.find((w) => w.workspace_id === workspaceId);
    if (workspace) {
      setActiveWorkspaceState(workspace);
    }
    void workspaceService
      .setActive(workspaceId)
      .then(() => {
        router.refresh();
      })
      .catch((err) => {
        console.error(err);
      });
  };

  const setWorkspaceData = (
    activeWorkspace: Workspace | null,
    availableWorkspaces: Workspace[],
  ) => {
    setActiveWorkspaceState(activeWorkspace);
    setAvailableWorkspacesState(availableWorkspaces);
  };

  return (
    <WorkspaceContext.Provider
      value={{ activeWorkspace, availableWorkspaces, setActiveWorkspace, setWorkspaceData }}
    >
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
