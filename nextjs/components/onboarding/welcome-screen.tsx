"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { useAuth } from "@clerk/nextjs";
import { userService } from "@/lib/services/user";
import type { ProviderInfo, UserProviderDetails } from "@/lib/services/provider";
import type { User, Workspace } from "@/lib/entity";
import { UserDetailsScreen } from "@/components/onboarding/user-details-screen";
import ConnectProviderScreen from "@/components/onboarding/connect-provider-screen";
import CreateCardScreen from "@/components/onboarding/create-card-screen";
import { AppLogo } from "../appLogo";

type OnboardingScreen = "user-details" | "connect-provider" | "create-card";

export default function WelcomeScreen({
  initialUser,
  initialActiveWorkspace,
  redirectUrl,
}: {
  initialUser: User;
  initialActiveWorkspace: Workspace | null;
  redirectUrl: string;
}) {
  const router = useRouter();
  const { getToken } = useAuth();

  const [user, setUser] = useState<User>(initialUser);
  const [catalogue, setCatalogue] = useState<ProviderInfo[]>([]);
  const [connectedUserProviders, setConnectedUserProviders] = useState<UserProviderDetails[]>([]);
  const [activeWorkspace] = useState<Workspace | null>(initialActiveWorkspace);
  const [currentScreen, setCurrentScreen] = useState<OnboardingScreen>("user-details");

  const handleFinishOnboarding = async () => {
    await userService.completeOnboarding();
    await getToken({ skipCache: true });
    router.push(redirectUrl);
  };


  return (<div className="relative overflow-hidden px-5 pb-15">
    <div className="fixed top-0 left-0 w-full z-5 py-4 backdrop-blur-[20px] flex items-center justify-center">
      <AppLogo pulse className="w-10" />
    </div>

    <div className="max-w-[450px] mx-auto w-full">
      {currentScreen == "user-details" &&
        <UserDetailsScreen
          user={user}
          activeWorkspace={activeWorkspace!}
          setUser={setUser}
          setCatalogue={setCatalogue}
          setConnectedUserProviders={setConnectedUserProviders}
          setCurrentScreen={setCurrentScreen}
        />
      }
      {currentScreen == "connect-provider" &&
        <ConnectProviderScreen
          activeWorkspace={activeWorkspace!}
          catalogue={catalogue}
          connectedUserProviders={connectedUserProviders}
          setConnectedUserProviders={setConnectedUserProviders}
          setCurrentScreen={setCurrentScreen}
        />
      }
      {currentScreen == "create-card" &&
        <CreateCardScreen
          activeWorkspace={activeWorkspace!}
          user={user}
          catalogue={catalogue}
          connectedUserProviders={connectedUserProviders}
          setConnectedUserProviders={setConnectedUserProviders}
          onFinishOnboarding={handleFinishOnboarding}
        />
      }
    </div>

  </div>)
}
