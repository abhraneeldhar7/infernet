/**
 * auth helpers. clerk owns sign up and sessions, these only describe the
 * routes that need it. protection itself runs in proxy.ts and in fastapi.
 */
export const AUTH_ROUTES = {
  login: "/login",
  afterLogin: "/workspace",
} as const;

export const PROTECTED_PREFIXES = ["/workspace", "/settings"] as const;

export const PUBLIC_ROUTES = ["/", "/login", "/sso"] as const;

export function isProtectedRoute(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
