"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { UserDetails } from "@/components/onboarding/user-details";
import { userService, type User } from "@/lib/services/user";
import { providerService, type Provider, type ProviderInfo } from "@/lib/services/provider";
import { workspaceService, type Workspace } from "@/lib/services/workspace";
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

async function retryRequest<T>(fn: () => Promise<T>, retries = 5, delay = 2000): Promise<T> {
  let tries = 0;
  while (true) {
    try {
      return await fn();
    } catch {
      tries += 1;
      if (tries >= retries) throw new Error(`request failed after ${retries} retries`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

export function WelcomeScreen() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = normalizeRedirect(searchParams.get("redirect_url"));
  const [screen, setScreen] = useState<Screen>("sso-visual");
  const [user, setUser] = useState<User | null>(null);
  const [providers, setProviders] = useState<ProviderInfo[] | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [workspaceProviders, setWorkspaceProviders] = useState<Provider[]>([]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || user) return;

    let cancelled = false;

    const stop = () => {
      cancelled = true;
    };

    const finishOnboarding = async () => {
      try {
        await userService.completeOnboarding();
        await getToken({ skipCache: true });
        router.push(redirectUrl);
      } catch {
        notifyServerProblem();
      }
    };

    const initialize = async () => {
      try {
        const [me, catalogue, active] = await Promise.all([
          retryRequest(() => userService.me()),
          retryRequest(() => providerService.catalogue()),
          retryRequest(() => workspaceService.active()),
        ]);
        if (cancelled) return;

        setUser(me.user);
        setProviders(catalogue);
        setWorkspace(active.active);

        if (cancelled) return;
        setScreen("user-details");

        const activeWorkspace = active.active;
        if (activeWorkspace) {
          const list = await retryRequest(() =>
            providerService.list(activeWorkspace.workspace_id),
          );
          setWorkspaceProviders(list);
        }

        if (cancelled) return;
        setScreen("connect-provider");
      } catch {
        if (cancelled) return;
        if (user) {
          await finishOnboarding();
          return;
        }
        notifyServerProblem();
      }
    };

    void initialize();
    return stop;
  }, [isLoaded, isSignedIn, redirectUrl]);

  return (
    <div className="px-5 w-full">
      {screen !== "sso-visual" &&
        <div className="flex justify-center py-5 w-full backdrop-blur-[10px] fixed top-0 w-full">
          <AppLogo className="w-10" pulse />
        </div>
      }
      {screen === "sso-visual" && <SSOVisuals />}
      <div className="mx-auto max-w-[450px] w-full pt-35 pb-30">
        {screen === "user-details" && user && (
          <UserDetails
            user={user}
            onComplete={(updated) => {
              setUser(updated);
              setScreen("connect-provider");
            }}
          />
        )}

        {screen === "connect-provider" && providers && workspace && (
          <ConnectProvider
            providers={providers}
            workspaceId={workspace.workspace_id}
            linkedProviders={workspaceProviders}
            onLinkedChange={(updated) => setWorkspaceProviders(updated)}
          />
        )}
      </div>
    </div>
  );
}
