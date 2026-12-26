"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Workspace } from "@/lib/entity";
import { getClientBootstrap } from "@/lib/services/bootstrap-client";
import { workspaceService } from "@/lib/services/workspace";

type WorkspaceProviderContext = {
  activeWorkspace: Workspace | null;
  availableWorkspaces: Workspace[];
  setActiveWorkspace: (workspaceId: string) => void;
  setWorkspaceData: (activeWorkspace: Workspace | null, availableWorkspaces: Workspace[]) => void;
};

const WorkspaceContext = createContext<WorkspaceProviderContext | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [activeWorkspace, setActiveWorkspaceState] = useState<Workspace | null>(null);
  const [availableWorkspaces, setAvailableWorkspacesState] = useState<Workspace[]>([]);

  useEffect(() => {
    let active = true;
    void getClientBootstrap()
      .then((bootstrap) => {
        if (!active) return;
        setActiveWorkspaceState(bootstrap.active_workspace);
        setAvailableWorkspacesState(bootstrap.available_workspaces);
      })
      .catch((err) => {
        console.error(err);
      });
    return () => {
      active = false;
    };
  }, []);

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
