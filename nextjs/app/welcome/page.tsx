import { Suspense, cache } from "react";
import { userService } from "@/lib/services/user";
import { workspaceService } from "@/lib/services/workspace";
import { normalizeRedirect } from "@/lib/redirect";
import WelcomeScreen from "@/components/onboarding/welcome-screen";
import { SSOVisuals } from "@/components/auth/SSO-visuals";

type WelcomeSearchParams = {
  redirect_url?: string | string[];
};

type OnboardingData = {
  user: Awaited<ReturnType<typeof userService.me>>["user"];
  activeWorkspace: Awaited<ReturnType<typeof workspaceService.active>>["active"];
};

const getOnboardingData = cache(async (): Promise<OnboardingData> => {
  const [me, { active: activeWorkspace }] = await Promise.all([
    userService.me(),
    workspaceService.active(true),
  ]);

  return {
    user: me.user,
    activeWorkspace,
  };
});

async function fetchWithRetry(
  fn: () => Promise<OnboardingData>,
  retries = 5,
  delayMs = 2000,
): Promise<OnboardingData> {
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

async function WelcomeContent({
  searchParams,
}: {
  searchParams: Promise<WelcomeSearchParams>;
}) {
  const params = await searchParams;
  const redirectUrl = normalizeRedirect(params.redirect_url);

  let data: OnboardingData;
  try {
    data = await fetchWithRetry(() => getOnboardingData());
  } catch {
    return null;
  }

  return (
    <WelcomeScreen
      initialUser={data.user}
      initialActiveWorkspace={data.activeWorkspace}
      redirectUrl={redirectUrl}
    />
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
