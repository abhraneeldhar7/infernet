"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@clerk/nextjs";

import { UserDetailsScreen } from "@/components/onboarding/user-details-screen";
import ConnectProviderScreen from "@/components/onboarding/connect-provider-screen";
import CreateCardScreen from "@/components/onboarding/create-card-screen";
import { bootstrapService } from "@/lib/services/bootstrap";
import { userService } from "@/lib/services/user";
import { normalizeRedirect } from "@/lib/redirect";
import { AppLogo } from "@/components/appLogo";
import type { ProviderInfo, UserProviderDetails } from "@/lib/services/provider";
import type { User, Workspace } from "@/lib/entity";
import { SSOVisuals } from "@/components/auth/SSO-visuals";

type OnboardingScreen = "user-details" | "connect-provider" | "create-card";

async function fetchWithRetry(
  fn: () => Promise<{ user: User; activeWorkspace: Workspace | null }>,
  retries = 5,
  delayMs = 2000,
) {
  let lastError: unknown;
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      if (i < retries - 1) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }
  throw lastError;
}

export default function WelcomePage() {
  return (
    <Suspense fallback={<SSOVisuals />}>
      <WelcomePageContent />
    </Suspense>
  );
}

function WelcomePageContent() {
  const router = useRouter();
  const { getToken } = useAuth();
  const searchParams = useSearchParams();
  const redirectUrl = normalizeRedirect(searchParams.get("redirect_url") ?? "");

  const [data, setData] = useState<{ user: User; activeWorkspace: Workspace | null } | null>(null);
  const [currentScreen, setCurrentScreen] = useState<OnboardingScreen>("user-details");
  const [user, setUser] = useState<User | null>(null);
  const [activeWorkspace, setActiveWorkspace] = useState<Workspace | null>(null);
  const [catalogue, setCatalogue] = useState<ProviderInfo[]>([]);
  const [connectedUserProviders, setConnectedUserProviders] = useState<UserProviderDetails[]>([]);

  useEffect(() => {
    let mounted = true;
    fetchWithRetry(async () => {
      const bootstrap = await bootstrapService.get();
      return {
        user: bootstrap.user,
        activeWorkspace: bootstrap.active_workspace,
      };
    })
      .then((result) => {
        if (mounted) {
          setData(result);
          setUser(result.user);
          setActiveWorkspace(result.activeWorkspace);
        }
      })
      .catch((err) => {
        console.error(err);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (!data) {
    return <SSOVisuals />;
  }

  const handleFinishOnboarding = async () => {
    await userService.completeOnboarding();
    await getToken({ skipCache: true });
    router.push(redirectUrl);
  };

  return (
    <div className="relative overflow-hidden px-5 pb-15">
      <div className="fixed top-0 left-0 w-full z-5 py-4 backdrop-blur-[20px] flex items-center justify-center">
        <AppLogo pulse className="w-10" />
      </div>

      <div className="max-w-[450px] mx-auto w-full">
        {currentScreen === "user-details" && (
          <UserDetailsScreen
            user={user!}
            activeWorkspace={activeWorkspace!}
            setUser={setUser}
            setCatalogue={setCatalogue}
            setConnectedUserProviders={setConnectedUserProviders}
            setCurrentScreen={setCurrentScreen}
          />
        )}
        {currentScreen === "connect-provider" && (
          <ConnectProviderScreen
            activeWorkspace={activeWorkspace!}
            catalogue={catalogue}
            connectedUserProviders={connectedUserProviders}
            setConnectedUserProviders={setConnectedUserProviders}
            setCurrentScreen={setCurrentScreen}
          />
        )}
        {currentScreen === "create-card" && (
          <CreateCardScreen
            activeWorkspace={activeWorkspace!}
            user={user!}
            catalogue={catalogue}
            connectedUserProviders={connectedUserProviders}
            setConnectedUserProviders={setConnectedUserProviders}
            onFinishOnboarding={handleFinishOnboarding}
          />
        )}
      </div>
    </div>
  );
}
