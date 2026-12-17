"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { SSOVisuals } from "@/components/auth/SSO-visuals";

export default function ProvisioningWait() {
  const router = useRouter();

  useEffect(() => {
    const interval = window.setInterval(() => {
      router.refresh();
    }, 2000);
    return () => window.clearInterval(interval);
  }, [router]);

  return <SSOVisuals />;
}
