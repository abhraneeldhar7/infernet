"use client";

import { useClerk } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";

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

  const init = async () => {
    if (!loading) {
      return;
    }
    try {
      const result = await userService.me();
      setUser(result.user);
      setMembership(result.membership);
    } catch {
      // keep the current user when the load fails
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- init runs once on mount
    void init();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  const logout = async () => {
    await signOut();
    router.push("/login");
  };

  const updateUser = async (input: UpdateUserInput) => {
    const updated = await userService.update(input);
    setUser(updated);
    return updated;
  };

  return (
    <UserContext.Provider value={{ user, membership, loading, logout, updateUser }}>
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
