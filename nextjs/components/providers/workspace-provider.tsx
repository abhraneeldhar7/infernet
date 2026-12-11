"use client";

import { useAuth } from "@clerk/nextjs";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

import { ENDPOINTS } from "@/lib/endpoints";
import { useWorkspaceStore } from "@/lib/store";
import type { Workspace } from "@/lib/types";

type WorkspaceContextValue = {
  activeWorkspace: Workspace | null;
  workspaces: Workspace[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  setActiveWorkspace: (workspace: Workspace) => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

async function fetchWorkspaces(token: string): Promise<Workspace[]> {
  const response = await fetch(ENDPOINTS.workspace.listAvailable(), {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { detail?: string };
    throw new Error(body.detail ?? "failed to load workspaces");
  }
  return (await response.json()) as Workspace[];
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { getToken } = useAuth();
  const activeWorkspace = useWorkspaceStore((state) => state.activeWorkspace);
  const workspaces = useWorkspaceStore((state) => state.workspaces);
  const setStoreActive = useWorkspaceStore((state) => state.setActiveWorkspace);
  const setStoreWorkspaces = useWorkspaceStore((state) => state.setWorkspaces);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback(
    (list: Workspace[]) => {
      setStoreWorkspaces(list);
      setStoreActive(list[0] ?? null);
    },
    [setStoreActive, setStoreWorkspaces],
  );

  const reload = useCallback(async () => {
    const token = await getToken();
    if (!token) {
      setError("not signed in");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      apply(await fetchWorkspaces(token));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "failed to load workspaces");
    } finally {
      setLoading(false);
    }
  }, [apply, getToken]);

  const setActiveWorkspace = useCallback(
    (workspace: Workspace) => {
      setStoreActive(workspace);
    },
    [setStoreActive],
  );

  useEffect(() => {
    let cancelled = false;

    getToken()
      .then((token) => (token ? fetchWorkspaces(token) : Promise.reject(new Error("not signed in"))))
      .then((list) => {
        if (!cancelled) apply(list);
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "failed to load workspaces");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [apply, getToken]);

  return (
    <WorkspaceContext.Provider
      value={{ activeWorkspace, workspaces, loading, error, reload, setActiveWorkspace }}
    >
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
