/**
 * workspace state shared across the dashboard.
 * the providers write here on load, any component reads from here.
 */
import { create } from "zustand";

import type { Workspace } from "@/lib/types";

type WorkspaceState = {
  activeWorkspace: Workspace | null;
  workspaces: Workspace[];
  setActiveWorkspace: (workspace: Workspace | null) => void;
  setWorkspaces: (workspaces: Workspace[]) => void;
  reset: () => void;
};

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  activeWorkspace: null,
  workspaces: [],
  setActiveWorkspace: (workspace) => set({ activeWorkspace: workspace }),
  setWorkspaces: (workspaces) => set({ workspaces }),
  reset: () => set({ activeWorkspace: null, workspaces: [] }),
}));
