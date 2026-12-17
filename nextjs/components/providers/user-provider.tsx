"use client";

import { useClerk } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { userService, type UpdateUserInput, type Membership } from "@/lib/services/user";
import type { User } from "@/lib/schema";

type UserContextValue = {
  user: User | null;
  membership: Membership[];
  loading: boolean;
  logout: () => Promise<void>;
  updateUser: (input: UpdateUserInput) => Promise<User>;
};

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({ children }: { children: React.ReactNode }) {
  const { signOut } = useClerk();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [membership, setMembership] = useState<Membership[]>([]);
  const [loading, setLoading] = useState(true);
  const initRef = useRef(false);

  const init = useCallback(async () => {
    if (!loading || initRef.current) {
      return;
    }
    initRef.current = true;
    try {
      const result = await userService.me();
      setUser(result.user);
      setMembership(result.membership);
    } catch {
      initRef.current = false;
      // keep the current user when the load fails
    } finally {
      setLoading(false);
    }
  }, [loading]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- runs once on mount
    void init();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on mount
  }, []);

  const logout = useCallback(async () => {
    await signOut();
    router.push("/login");
  }, [signOut, router]);

  const updateUser = useCallback(async (input: UpdateUserInput) => {
    const updated = await userService.update(input);
    setUser(updated);
    return updated;
  }, []);

  const value = useMemo(() => ({
    user,
    membership,
    loading,
    logout,
    updateUser,
  }), [user, membership, loading, logout, updateUser]);

  return (
    <UserContext.Provider value={value}>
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
