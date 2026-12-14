"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getToken } from "@clerk/nextjs";
import { toast } from "sonner";

import { normalizeRedirect } from "@/lib/redirect";
import { userService } from "@/lib/services/user";
import { SSOVisuals } from "./SSO-visuals";

export function WelcomeScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = normalizeRedirect(searchParams.get("redirect_url"));
  const [loading, setLoading] = useState(false);

  const completeOnboarding = async () => {
    if (loading) {
      return;
    }
    setLoading(true);
    try {
      await userService.completeOnboarding();
      await getToken({ skipCache: true });
      router.push(redirectUrl);
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "failed to finish onboarding");
      setLoading(false);
    }
  };

  return (
    <div className="px-5 w-full">
      <SSOVisuals />
      <div className="mx-auto max-w-[500px] w-full pt-20">
      </div>
    </div>
  );
}
