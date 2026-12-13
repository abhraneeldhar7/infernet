"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getToken } from "@clerk/nextjs";
import { toast } from "sonner";

import { AppMark } from "@/components/shared/app-mark";
import { Button } from "@/components/ui/button";
import { normalizeRedirect } from "@/lib/redirect";
import { userService } from "@/lib/services/user";

export function WelcomeScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = normalizeRedirect(searchParams.get("redirect_url"));
  const [loading, setLoading] = useState(false);

  const finish = async () => {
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
    <div className="px-5">
      <div className="mx-auto flex min-h-[100svh] w-full max-w-[400px] flex-col items-center justify-start gap-[30px] pt-[10vh]">
        <AppMark />

        <h1 className="text-xl sm:text-lg">Welcome to Infernet</h1>

        <p className="text-center text-sm text-muted-foreground">
          One last step before you can use your providers.
        </p>

        <Button className="w-full" loading={loading} onClick={() => void finish()}>
          Finish setup
        </Button>
      </div>
    </div>
  );
}
