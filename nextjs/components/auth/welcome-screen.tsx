"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { UserDetails } from "@/components/onboarding/user-details";
import CreateCard from "@/components/onboarding/create-card";
import { userService } from "@/lib/services/user";
import { providerService, type ProviderInfo } from "@/lib/services/provider";
import { workspaceService } from "@/lib/services/workspace";
import type { User, UserProvider, Workspace } from "@/lib/schema";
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
      if (tries >= retries) throw new Error(`request failed after ${tries} retries`);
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
  const [providersCatalog, setProvidersCatalog] = useState<ProviderInfo[] | null>(null);
  const [userProviders, setUserProviders] = useState<UserProvider[]>([]);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);

  async function finishOnboarding() {
    // toast.info("Onboarding done");
    // return;
    try {
      await userService.completeOnboarding();
      await getToken({ skipCache: true });
      router.push(redirectUrl);
    } catch {
      notifyServerProblem();
    }
  }

  useEffect(() => {
    if (!isLoaded || !isSignedIn || user) return;

    let cancelled = false;

    const stop = () => {
      cancelled = true;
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
        setProvidersCatalog(catalogue);
        setWorkspace(active.active);

        const activeWorkspace = active.active;
        if (activeWorkspace) {
          const list = await retryRequest(() =>
            providerService.list(activeWorkspace.workspace_id),
          );
          setUserProviders(list);
        }

        if (cancelled) return;
        setScreen("user-details");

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
        <div className="flex justify-center py-5 w-full backdrop-blur-[40px] fixed top-0 w-full z-5">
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

        {screen === "connect-provider" && providersCatalog && workspace && (
          <ConnectProvider
            providers={providersCatalog}
            workspaceId={workspace.workspace_id}
            userProviders={userProviders}
            onUserProvidersChange={(updated) => setUserProviders(updated)}
            onDone={() => setScreen("create-card")}
          />
        )}

        {screen === "create-card" && user && workspace && providersCatalog && (
          <CreateCard
            workspace={workspace}
            user={user}
            userProviders={userProviders}
            providersCatalog={providersCatalog}
            onComplete={() => {
              finishOnboarding();
            }}
          />
        )}
      </div>
    </div>
  );
}