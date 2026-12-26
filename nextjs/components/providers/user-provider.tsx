"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import type { ClerkMembership, User } from "@/lib/entity";
import { getClientBootstrap } from "@/lib/services/bootstrap-client";

type UserProviderContext = {
  user: User | null;
  membership: ClerkMembership[];
  setUser: (user: User | null) => void;
  logout: () => Promise<void>;
};

const UserContext = createContext<UserProviderContext | null>(null);

export function UserProvider({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [membership, setMembership] = useState<ClerkMembership[]>([]);

  useEffect(() => {
    let active = true;
    void getClientBootstrap()
      .then((bootstrap) => {
        if (!active) return;
        setUser(bootstrap.user);
        setMembership(bootstrap.membership);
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

  return (
    <UserContext.Provider value={{ user, membership, setUser, logout }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUserProvider() {
  const ctx = useContext(UserContext);
  if (!ctx) {
    throw new Error("useUserProvider must be used within a UserProvider");
  }
  return ctx;
}
