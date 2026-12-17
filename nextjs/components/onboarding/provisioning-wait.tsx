"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { SSOVisuals } from "@/components/auth/SSO-visuals";

const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 2000;

export default function ProvisioningWait() {
  const router = useRouter();
  const { getToken } = useAuth();
  const [run, setRun] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timeoutId: number | undefined;
    let attempts = 0;

    const scheduleRetry = () => {
      timeoutId = window.setTimeout(async () => {
        attempts += 1;
        try {
          await getToken({ skipCache: true });
        } catch {
          // keep refreshing even if the token refresh fails
        }
        if (cancelled) return;
        router.refresh();
        if (attempts >= MAX_RETRIES) {
          timeoutId = window.setTimeout(() => {
            if (cancelled) return;
            toast.error("There's a problem with our server", {
              duration: 10000,
              action: {
                label: "Try again",
                onClick: () => setRun((value) => value + 1),
              },
            });
          }, RETRY_DELAY_MS);
          return;
        }
        scheduleRetry();
      }, RETRY_DELAY_MS);
    };

    scheduleRetry();
    return () => {
      cancelled = true;
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [getToken, router, run]);

  return <SSOVisuals />;
}
