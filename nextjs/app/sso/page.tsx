"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";

export default function SSOCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    // clerk renders the handler itself, this only covers a stale navigation
    const timeout = window.setTimeout(() => router.replace("/workspace"), 15000);
    return () => window.clearTimeout(timeout);
  }, [router]);

  return (
    <div className="flex min-h-[100svh] items-center justify-center">
      <AuthenticateWithRedirectCallback
        signInForceRedirectUrl="/workspace"
        signUpForceRedirectUrl="/workspace"
      />
    </div>
  );
}
