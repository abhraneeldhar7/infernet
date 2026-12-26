export const LOGIN_PATH = "/login";
export const SSO_PATH = "/sso";
export const ONBOARDING_PATH = "/welcome";

const AUTH_PATHS = new Set([LOGIN_PATH, SSO_PATH]);
const PROTECTED_PREFIXES = ["/dashboard", "/card", "/provider", "/settings"];

export function isAuthPath(pathname: string): boolean {
  return AUTH_PATHS.has(pathname);
}

export function isOnboardingPath(pathname: string): boolean {
  return pathname === ONBOARDING_PATH;
}

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
