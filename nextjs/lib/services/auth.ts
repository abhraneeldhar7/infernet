export const AUTH_ROUTES = {
  login: "/login",
  afterLogin: "/dashboard",
} as const;

export const PROTECTED_PREFIXES = ["/dashboard"] as const;

export const PUBLIC_ROUTES = ["/", "/login", "/sso"] as const;

export function isProtectedRoute(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
