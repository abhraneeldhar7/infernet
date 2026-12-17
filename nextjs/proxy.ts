import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";

import { APP_HOME_ROUTE, normalizeRedirect } from "@/lib/redirect";

const loginPath = "/login";
const ssoPath = "/sso";
const onboardingPath = "/welcome";
const protectedPaths = ["/dashboard", "/card", "/pool", "/settings"];

const authPaths = new Set([loginPath, ssoPath]);

function isProtectedPath(pathname: string) {
  return protectedPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

function redirectTo(path: string, request: NextRequest, redirectUrl?: string) {
  const url = request.nextUrl.clone();
  url.pathname = path;
  url.search = "";

  if (redirectUrl) {
    url.searchParams.set("redirect_url", normalizeRedirect(redirectUrl));
  }

  return NextResponse.redirect(url);
}

export default clerkMiddleware(async (auth, request) => {
  const { isAuthenticated, sessionClaims } = await auth();
  const { pathname, search } = request.nextUrl;

  const isAuthRoute = authPaths.has(pathname);
  const isOnboardingRoute = pathname === onboardingPath;
  const isOnboardingComplete = sessionClaims?.isOnboardingComplete === true;

  if (isAuthRoute) {
    if (isAuthenticated) {
      return redirectTo(APP_HOME_ROUTE, request);
    }
    return;
  }

  if (isOnboardingRoute) {
    if (!isAuthenticated) {
      return redirectTo(loginPath, request);
    }
    if (isOnboardingComplete) {
      return redirectTo(APP_HOME_ROUTE, request);
    }
    return;
  }

  // everything not auth, onboarding or protected is public
  if (!isProtectedPath(pathname)) {
    return;
  }

  if (!isAuthenticated) {
    return redirectTo(loginPath, request, `${pathname}${search}`);
  }

  if (!isOnboardingComplete) {
    return redirectTo(onboardingPath, request, `${pathname}${search}`);
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
  ],
};
