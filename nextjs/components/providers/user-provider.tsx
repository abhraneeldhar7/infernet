"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

import { ENDPOINTS } from "@/lib/endpoints";
import type { User } from "@/lib/types";

type UserContextValue = {
  user: User | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  logout: () => Promise<void>;
};

const UserContext = createContext<UserContextValue | null>(null);

async function fetchMe(token: string): Promise<User> {
  const response = await fetch(ENDPOINTS.user.me(), {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { detail?: string };
    throw new Error(body.detail ?? "failed to load user");
  }
  return (await response.json()) as User;
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  const { getToken } = useAuth();
  const { signOut } = useClerk();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      setUser(await fetchMe(token));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "failed to load user");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  const logout = useCallback(async () => {
    await signOut({ redirectUrl: "/login" });
  }, [signOut]);

  useEffect(() => {
    let cancelled = false;

    getToken()
      .then((token) => (token ? fetchMe(token) : Promise.reject(new Error("not signed in"))))
      .then((result) => {
        if (!cancelled) setUser(result);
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
  }, [getToken]);

  return (
    <UserContext.Provider value={{ user, loading, error, reload, logout }}>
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
