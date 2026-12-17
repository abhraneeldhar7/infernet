import type { Metadata } from "next";
import { Suspense } from "react";

import { AppLogo } from "@/components/appLogo";
import { SSOVisuals } from "@/components/auth/SSO-visuals";
import ConnectProvider from "@/components/onboarding/connect-provider";
import CreateCard from "@/components/onboarding/create-card";
import ProvisioningWait from "@/components/onboarding/provisioning-wait";
import { UserDetails } from "@/components/onboarding/user-details";
import { getOnboardingData } from "@/features/onboarding/queries";
import { resolveOnboardingStep } from "@/features/onboarding/steps";
import { ApiError } from "@/lib/api/server";
import { normalizeRedirect } from "@/lib/redirect";

export const metadata: Metadata = {
  title: "Welcome",
};

type WelcomeSearchParams = {
  step?: string | string[];
  redirect_url?: string | string[];
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function WelcomeContent({
  searchParams,
}: {
  searchParams: Promise<WelcomeSearchParams>;
}) {
  const params = await searchParams;
  const redirectUrl = normalizeRedirect(params.redirect_url);
  const requestedStep = first(params.step);

  let data;
  try {
    data = await getOnboardingData();
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 401) {
      return <ProvisioningWait />;
    }
    throw caught;
  }

  if (!data.workspace) {
    return <ProvisioningWait />;
  }

  const step = resolveOnboardingStep(requestedStep, data.providers);

  return (
    <div className="px-5 w-full">
      <div className="flex justify-center py-5 w-full backdrop-blur-[40px] fixed top-0 w-full z-5">
        <AppLogo className="w-10" pulse />
      </div>
      <div className="mx-auto max-w-[450px] w-full pt-35 pb-30">
        {step === "user-details" && (
          <UserDetails user={data.user} redirectUrl={redirectUrl} />
        )}
        {step === "connect-provider" && (
          <ConnectProvider
            providers={data.catalogue}
            userProviders={data.providers}
            redirectUrl={redirectUrl}
          />
        )}
        {step === "create-card" && (
          <CreateCard
            workspace={data.workspace}
            user={data.user}
            userProviders={data.providers}
            providersCatalog={data.catalogue}
            redirectUrl={redirectUrl}
          />
        )}
      </div>
    </div>
  );
}

export default function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<WelcomeSearchParams>;
}) {
  return (
    <Suspense fallback={<SSOVisuals />}>
      <WelcomeContent searchParams={searchParams} />
    </Suspense>
  );
}
