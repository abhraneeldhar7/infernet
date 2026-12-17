import type { UserProvider } from "@/lib/schema";

export type OnboardingStep = "user-details" | "connect-provider" | "create-card";

export const ONBOARDING_STEPS: OnboardingStep[] = [
  "user-details",
  "connect-provider",
  "create-card",
];

export function isOnboardingStep(value: string | undefined): value is OnboardingStep {
  return value !== undefined && (ONBOARDING_STEPS as string[]).includes(value);
}

export function hasConnectedProvider(providers: UserProvider[]): boolean {
  return providers.some((provider) => provider.encrypted_key !== null);
}

export function resolveOnboardingStep(
  requested: string | undefined,
  providers: UserProvider[],
): OnboardingStep {
  const connected = hasConnectedProvider(providers);

  if (!isOnboardingStep(requested)) {
    return connected ? "create-card" : "user-details";
  }
  if (requested === "create-card" && !connected) {
    return "connect-provider";
  }
  return requested;
}

export function onboardingHref(step: OnboardingStep, redirectUrl: string): string {
  const params = new URLSearchParams({ step });
  if (redirectUrl) {
    params.set("redirect_url", redirectUrl);
  }
  return `/welcome?${params.toString()}`;
}
