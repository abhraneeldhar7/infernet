"use client";

/**
 * fetches the signed-in user once and shares it with every page.
 * the user details always come from our own api, never from the clerk sdk.
 */
import { useClerk } from "@clerk/nextjs";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

import type { Me } from "@/lib/types";

type UserContextValue = {
  user: Me["user"] | null;
  workspace: Me["workspace"] | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  logout: () => Promise<void>;
};

const UserContext = createContext<UserContextValue | null>(null);

async function fetchMe(): Promise<Me> {
  const response = await fetch("/api/me", { cache: "no-store" });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { detail?: string };
    throw new Error(body.detail ?? "failed to load user");
  }
  return (await response.json()) as Me;
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  const { signOut } = useClerk();
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setMe(await fetchMe());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "failed to load user");
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut({ redirectUrl: "/login" });
  }, [signOut]);

  useEffect(() => {
    let cancelled = false;

    fetchMe()
      .then((result) => {
        if (!cancelled) setMe(result);
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "failed to load user");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <UserContext.Provider
      value={{
        user: me?.user ?? null,
        workspace: me?.workspace ?? null,
        loading,
        error,
        reload,
        logout,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error("useUser must be used inside UserProvider");
  }
  return context;
}
