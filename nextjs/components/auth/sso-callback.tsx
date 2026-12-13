"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";

import { APP_HOME_ROUTE } from "@/lib/redirect";

export function SSOCallback() {
  const router = useRouter();

  useEffect(() => {
    // clerk handles the callback, this only covers a stale navigation
    const timeout = window.setTimeout(() => router.replace(APP_HOME_ROUTE), 15000);
    return () => window.clearTimeout(timeout);
  }, [router]);

  return (
    <div className="flex min-h-[100svh] items-center justify-center">
      <AuthenticateWithRedirectCallback />
    </div>
  );
}
