"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useClerk } from "@clerk/nextjs";
import { GithubLogo } from "@/components/auth/github-logo";
import { GoogleLogo } from "@/components/auth/google-logo";
import {
  SignInForm,
  SignUpForm,
  VerifyForm,
  firstClerkError,
} from "@/components/auth/account-forms";
import { Button } from "@/components/ui/button";
import { normalizeRedirect } from "@/lib/redirect";
import { AppLogo } from "@/components/shared/app-logo";

type Mode = "signup" | "signin";
type Screen = "signup" | "signin" | "verify";
type OAuthStrategy = "oauth_google" | "oauth_github";

const OAUTH_BUTTONS: { strategy: OAuthStrategy; label: string; icon: () => React.ReactNode }[] = [
  { strategy: "oauth_google", label: "Continue with Google", icon: () => <GoogleLogo className="size-4" /> },
  { strategy: "oauth_github", label: "Continue with GitHub", icon: () => <GithubLogo className="size-4" /> },
];

export function LoginScreen() {
  const clerk = useClerk();
  const searchParams = useSearchParams();
  const redirectUrl = normalizeRedirect(searchParams.get("redirect_url"));
  const [mode, setMode] = useState<Mode>("signup");
  const [screen, setScreen] = useState<Screen>("signup");
  const [pendingOAuth, setPendingOAuth] = useState<OAuthStrategy | null>(null);
  const [signInLoading, setSignInLoading] = useState(false);
  const [signUpLoading, setSignUpLoading] = useState(false);
  const [email, setEmail] = useState("");

  const isAnyLoading = pendingOAuth !== null || signInLoading || signUpLoading;

  const switchMode = (next: Mode) => {
    if (isAnyLoading) return;
    setMode(next);
    setScreen(next);
  };

  const handleOAuth = async (strategy: OAuthStrategy) => {
    if (!clerk.loaded || !clerk.client) {
      toast.error("Auth is still loading. Please try again.");
      return;
    }
    setPendingOAuth(strategy);
    try {
      await clerk.client.signIn.authenticateWithRedirect({
        strategy,
        redirectUrl: "/sso",
        redirectUrlComplete: redirectUrl,
      });
    } catch (err) {
      toast.error(firstClerkError(err) ?? "Failed to start sign in");
      setPendingOAuth(null);
    }
  };

  return (
    <div className="px-5">
      <div className="mx-auto flex min-h-[100svh] w-full max-w-[400px] flex-col items-center justify-start gap-6 pt-20">
        <AppLogo className="w-20" />

        <h1 className="text-xl leading-none">{mode === "signin" ? "Welcome back" : "Infernet"}</h1>

        {screen === "verify" ? (
          <VerifyForm
            email={email}
            mode={mode}
            redirectUrl={redirectUrl}
            globalLoading={isAnyLoading}
            saveLoading={mode === "signup" ? signUpLoading : signInLoading}
            setSaveLoading={mode === "signup" ? setSignUpLoading : setSignInLoading}
            onBack={() => setScreen(mode)}
          />
        ) : (
          <div className="flex w-full flex-col gap-4">
            {mode === "signin" ? (
              <SignInForm
                redirectUrl={redirectUrl}
                globalLoading={isAnyLoading}
                saveLoading={signInLoading}
                setSaveLoading={setSignInLoading}
                onScreenChange={setScreen}
                onEmailChange={setEmail}
              />
            ) : (
              <SignUpForm
                globalLoading={isAnyLoading}
                saveLoading={signUpLoading}
                setSaveLoading={setSignUpLoading}
                onScreenChange={setScreen}
                onEmailChange={setEmail}
              />
            )}

            <p className="hidden text-center text-xs text-muted-foreground sm:block fadeInUp" style={{ animationDelay: "200ms" }}>or</p>

            <div className="flex w-full flex-col gap-0.5">
              {OAUTH_BUTTONS.map(({ strategy, label, icon }, index) => (
                <Button
                  key={strategy}
                  variant="ghost"
                  loading={pendingOAuth == strategy}
                  disabled={isAnyLoading}
                  className="fadeInUp"
                  style={{ animationDelay: `${index + 2}00ms` }}
                  onClick={() => handleOAuth(strategy)}
                >
                  {icon()}
                  {label}
                </Button>
              ))}
            </div>

            <div className="flex justify-center text-sm underline underline-offset-4">
              {mode === "signin" ? (
                <button type="button" disabled={isAnyLoading} onClick={() => switchMode("signup")}>
                  Create a new account
                </button>
              ) : (
                <button type="button" disabled={isAnyLoading} onClick={() => switchMode("signin")}>
                  Already have an account?
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
