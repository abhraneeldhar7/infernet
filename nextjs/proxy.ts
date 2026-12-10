import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

/**
 * route protection. this is an optimistic check, fastapi verifies the token
 * again on every request. Next 16 names this file proxy.ts.
 */
const isProtectedRoute = createRouteMatcher(["/workspace(.*)", "/settings(.*)"]);

export default clerkMiddleware(async (auth, request) => {
  if (isProtectedRoute(request)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // skip next internals and static files, run on everything else
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
