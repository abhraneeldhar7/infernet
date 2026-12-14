"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { toast } from "sonner";

import { UserDetails } from "@/components/onboarding/user-details";
import { userService, type User } from "@/lib/services/user";
import { SSOVisuals } from "./SSO-visuals";
import { AppLogo } from "../appLogo";

type Screen = "sso-visual" | "user-details" | "connect-provider" | "create-card";

export function WelcomeScreen() {
  const { isLoaded, isSignedIn } = useAuth();
  const [screen, setScreen] = useState<Screen>("sso-visual");
  const [user, setUser] = useState<User | null>(null);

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

    const check = async () => {
      timeout = undefined;
      tries += 1;
      try {
        const me = await userService.me();
        if (cancelled) return;
        stop();
        setUser(me.user);
        setScreen("user-details");
      } catch {
        if (cancelled) return;
        if (tries >= 5) {
          stop();
          toast("There's a problem wit our server", {
            duration: 10,
            action: {
              label: "Contact me",
              onClick: () => {
                window.location.href = "https://x.com/veryNeel";
              },
            },
          });
          return;
        }
        timeout = window.setTimeout(check, 2000);
      }
    };

    void check();
    return stop;
  }, [isLoaded, isSignedIn, user]);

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
      </div>
    </div>
  );
}
