"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import type { ClerkMembership, User, Workspace } from "@/lib/entity";
import { getClientBootstrap } from "@/lib/services/bootstrap-client";
import { workspaceService } from "@/lib/services/workspace";

type DashboardContext = {
  user: User | null;
  membership: ClerkMembership[];
  setUser: (user: User | null) => void;
  logout: () => Promise<void>;
  activeWorkspace: Workspace | null;
  availableWorkspaces: Workspace[];
  setActiveWorkspace: (workspaceId: string) => void;
  setWorkspaceData: (activeWorkspace: Workspace | null, availableWorkspaces: Workspace[]) => void;
};

const DashboardContext = createContext<DashboardContext | null>(null);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [membership, setMembership] = useState<ClerkMembership[]>([]);
  const [activeWorkspace, setActiveWorkspaceState] = useState<Workspace | null>(null);
  const [availableWorkspaces, setAvailableWorkspacesState] = useState<Workspace[]>([]);

  useEffect(() => {
    let active = true;
    void getClientBootstrap()
      .then((bootstrap) => {
        if (!active) return;
        setUser(bootstrap.user);
        setMembership(bootstrap.membership);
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

  const logout = async () => {
    await signOut();
    router.push("/login");
  };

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
    <DashboardContext.Provider
      value={{
        user,
        membership,
        setUser,
        logout,
        activeWorkspace,
        availableWorkspaces,
        setActiveWorkspace,
        setWorkspaceData,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error("useDashboard must be used within a DashboardProvider");
  }
  return ctx;
}
