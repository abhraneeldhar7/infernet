"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { APP_HOME_ROUTE } from "@/lib/redirect";
import { AppLogo } from "@/components/shared/app-logo";
import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";

export function SSOVisuals({ enable = false }: { enable?: boolean }) {
  const router = useRouter();

  useEffect(() => {
    if (!enable) return;
    const timeout = window.setTimeout(() => router.replace(APP_HOME_ROUTE), 15000);
    return () => window.clearTimeout(timeout);
  }, [router]);

  return (
    <div className="px-5 h-screen flex justify-center items-center flex-col gap-5">
      <AppLogo pulse className="w-20" />
      <h1 className="shimmer text-md font-semibold">Signin you in</h1>

      {enable &&
        <AuthenticateWithRedirectCallback />
      }
    </div>
  );
}
