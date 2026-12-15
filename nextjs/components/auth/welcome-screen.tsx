"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { UserDetails } from "@/components/onboarding/user-details";
import { userService, type User } from "@/lib/services/user";
import { providerService, type ProviderInfo } from "@/lib/services/provider";
import { normalizeRedirect } from "@/lib/redirect";
import { SSOVisuals } from "./SSO-visuals";
import { AppLogo } from "../appLogo";
import ConnectProvider from "../onboarding/connect-provider";

type Screen = "sso-visual" | "user-details" | "connect-provider" | "create-card";

function notifyServerProblem() {
  toast("There's a problem wit our server", {
    duration: 10,
    action: {
      label: "Contact me",
      onClick: () => {
        window.location.href = "https://x.com/veryNeel";
      },
    },
  });
}

export function WelcomeScreen() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = normalizeRedirect(searchParams.get("redirect_url"));
  const [screen, setScreen] = useState<Screen>("sso-visual");
  const [user, setUser] = useState<User | null>(null);
  const [providers, setProviders] = useState<ProviderInfo[] | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || user) return;

    let cancelled = false;
    let tries = 0;
    let timeout: number | undefined;

    const stop = () => {
      cancelled = true;
      if (timeout) window.clearTimeout(timeout);
      timeout = undefined;
    };

    const finishOnboarding = async () => {
      return;
      try {
        await userService.completeOnboarding();
        await getToken({ skipCache: true });
        router.push(redirectUrl);
      } catch {
        notifyServerProblem();
      }
    };

    const check = async () => {
      timeout = undefined;
      tries += 1;
      const [me, catalogue] = await Promise.allSettled([
        userService.me(),
        providerService.catalogue(),
      ]);
      if (cancelled) return;

      if (me.status === "fulfilled" && catalogue.status === "fulfilled") {
        stop();
        setUser(me.value.user);
        setProviders(catalogue.value);
        setScreen("user-details");
        return;
      }

      if (tries >= 5) {
        stop();
        if (me.status === "fulfilled") {
          await finishOnboarding();
          return;
        }
        notifyServerProblem();
        return;
      }

      timeout = window.setTimeout(check, 2000);
    };

    void check();
    return stop;
  }, [isLoaded, isSignedIn, user, getToken, router, redirectUrl]);

  return (
    <div className="px-5 w-full">
      {screen !== "sso-visual" &&
        <div className="flex justify-center py-5 w-full">
          <AppLogo className="w-10" pulse />
        </div>
      }
      {screen === "sso-visual" && <SSOVisuals />}
      <div className="mx-auto max-w-[450px] w-full pt-30">
        {screen === "user-details" && user && (
          <UserDetails
            user={user}
            onComplete={(updated) => {
              setUser(updated);
              setScreen("connect-provider");
            }}
          />
        )}

        {screen === "connect-provider" && providers && <ConnectProvider providers={providers} />}


      </div>
    </div>
  );
}
