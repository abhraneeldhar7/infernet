import { LOGIN_PATH, ONBOARDING_PATH, SSO_PATH } from "@/lib/auth/guards";

export const APP_HOME_ROUTE = process.env.NEXT_PUBLIC_APP_HOME_ROUTE ?? "/dashboard";
export const DEFAULT_REDIRECT = APP_HOME_ROUTE;

const APP_ORIGIN = process.env.NEXT_PUBLIC_APP_ORIGIN;
const BLOCKED_TARGETS = [LOGIN_PATH, SSO_PATH, ONBOARDING_PATH];

export function normalizeRedirect(value: string | string[] | null | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
    return DEFAULT_REDIRECT;
  }

  let parsed: URL;
  try {
    parsed = new URL(raw, APP_ORIGIN);
  } catch {
    return DEFAULT_REDIRECT;
  }
  if (parsed.origin !== APP_ORIGIN) {
    return DEFAULT_REDIRECT;
  }

  const target = `${parsed.pathname}${parsed.search}`;
  const blocked = BLOCKED_TARGETS.some((path) => target === path || target.startsWith(`${path}?`));
  return blocked ? DEFAULT_REDIRECT : target;
}
