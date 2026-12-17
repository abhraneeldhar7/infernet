import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";

import {
  LOGIN_PATH,
  isAuthPath,
  isOnboardingPath,
  isProtectedPath,
} from "@/lib/auth/guards";
import { APP_HOME_ROUTE, normalizeRedirect } from "@/lib/redirect";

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

  const onboardingComplete = sessionClaims?.isOnboardingComplete === true;

  if (isAuthPath(pathname)) {
    if (isAuthenticated) {
      return redirectTo(APP_HOME_ROUTE, request);
    }
    return;
  }

  if (isOnboardingPath(pathname)) {
    if (!isAuthenticated) {
      return redirectTo(LOGIN_PATH, request);
    }
    if (onboardingComplete) {
      return redirectTo(APP_HOME_ROUTE, request);
    }
    return;
  }

  if (!isProtectedPath(pathname)) {
    return;
  }

  if (!isAuthenticated) {
    return redirectTo(LOGIN_PATH, request, `${pathname}${search}`);
  }

  if (!onboardingComplete) {
    return redirectTo("/welcome", request, `${pathname}${search}`);
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
  ],
};
