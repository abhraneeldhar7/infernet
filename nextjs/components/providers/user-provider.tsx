"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import type { User } from "@/lib/schema";

type UserProviderContext = {
  user: User | null;
  setUser: (user: User | null) => void;
  logout: () => Promise<void>;
};

const UserContext = createContext<UserProviderContext | null>(null);

export function UserProvider({
  initialUser,
  children,
}: {
  initialUser: User | null;
  children: ReactNode;
}) {
  const { signOut } = useAuth();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(initialUser);

  const logout = async () => {
    await signOut();
    router.push("/login");
  };

  return (
    <UserContext.Provider value={{ user, setUser, logout }}>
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
