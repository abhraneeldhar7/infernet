"use client";

import { createContext, useContext, useEffect, useState } from "react";

import { workspaceService } from "@/lib/services/workspace";
import type { Workspace } from "@/lib/services/workspace";

const WORKSPACE_STORAGE_KEY = "infernet.last_accessed_workspace_id";

function readWorkspaceId(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
}

function writeWorkspaceId(workspaceId: string): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(WORKSPACE_STORAGE_KEY, workspaceId);
}

type WorkspaceContextValue = {
  activeWorkspace: Workspace | null;
  workspaces: Workspace[];
  loading: boolean;
  setActiveWorkspace: (workspace: Workspace) => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [activeWorkspace, setActiveWorkspaceState] = useState<Workspace | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);

  const init = async () => {
    if (!loading) {
      return;
    }
    try {
      const result = await workspaceService.active(readWorkspaceId());
      setWorkspaces(result.workspaces);
      setActiveWorkspaceState(result.active);
      if (result.active) {
        writeWorkspaceId(result.active.workspace_id);
      }
    } catch {
      // keep the current workspace when the load fails
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- init runs once on mount
    void init();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  const setActiveWorkspace = (workspace: Workspace) => {
    setActiveWorkspaceState(workspace);
    writeWorkspaceId(workspace.workspace_id);
  };

  return (
    <WorkspaceContext.Provider value={{ activeWorkspace, workspaces, loading, setActiveWorkspace }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspaces() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspaces must be used inside WorkspaceProvider");
  }
  return context;
}
