"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useClerk } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { AUTH_CODE_LENGTH, AUTH_PASSWORD_MIN, USER_NAME_MIN } from "@/lib/limits";

export function firstClerkError(err: unknown): string | null {
  const errors = (err as { errors?: Array<{ message?: string }> })?.errors;
  return errors?.[0]?.message ?? null;
}

type SignUpFormProps = {
  globalLoading: boolean;
  saveLoading: boolean;
  setSaveLoading: (v: boolean) => void;
  onScreenChange: (screen: "signup" | "verify") => void;
  onEmailChange: (email: string) => void;
};

export function SignUpForm({
  globalLoading,
  saveLoading,
  setSaveLoading,
  onScreenChange,
  onEmailChange,
}: SignUpFormProps) {
  const clerk = useClerk();
  const [formValid, setFormValid] = useState(false);
  const [account, setAccount] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const isDisabled = saveLoading || globalLoading;
  const authLoaded = clerk.loaded && !!clerk.client;

  const update = (key: keyof typeof account, value: string) => {
    const next = { ...account, [key]: value };
    setAccount(next);
    setFormValid(
      next.name.trim().length >= USER_NAME_MIN &&
      next.email.includes("@") &&
      next.password.length >= AUTH_PASSWORD_MIN &&
      next.password === next.confirmPassword,
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDisabled) return;
    if (account.password !== account.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    if (!clerk.loaded || !clerk.client) return;
    setSaveLoading(true);
    try {
      const parts = account.name.trim().split(/\s+/);
      await clerk.client.signUp.create({
        firstName: parts[0],
        lastName: parts.slice(1).join(" ") || undefined,
        emailAddress: account.email,
        password: account.password,
      });
      await clerk.client.signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      onEmailChange(account.email);
      onScreenChange("verify");
      toast.success("Verification code sent to your email");
    } catch (err) {
      toast.error(firstClerkError(err) ?? "Failed to create the account");
    } finally {
      setSaveLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full">
      <FieldGroup>
        <Field className="fadeInUp" style={{ animationDelay: "0ms" }}>
          <FieldLabel htmlFor="signup-name">Name</FieldLabel>
          <Input
            id="signup-name"
            autoComplete="name"
            placeholder="your name"
            value={account.name}
            onChange={(event) => update("name", event.target.value)}
            disabled={isDisabled}
            required
          />
        </Field>
        <Field className="fadeInUp" style={{ animationDelay: "100ms" }}>
          <FieldLabel htmlFor="signup-email">Email</FieldLabel>
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={account.email}
            onChange={(event) => update("email", event.target.value)}
            disabled={isDisabled}
            required
          />
        </Field>
        <Field className="fadeInUp" style={{ animationDelay: "200ms" }}>
          <FieldLabel htmlFor="signup-password">Password</FieldLabel>
          <Input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            value={account.password}
            onChange={(event) => update("password", event.target.value)}
            disabled={isDisabled}
            required
          />
        </Field>
        <Field className="fadeInUp" style={{ animationDelay: "300ms" }}>
          <FieldLabel htmlFor="signup-confirm">Confirm password</FieldLabel>
          <Input
            id="signup-confirm"
            type="password"
            autoComplete="new-password"
            value={account.confirmPassword}
            onChange={(event) => update("confirmPassword", event.target.value)}
            disabled={isDisabled}
            required
          />
        </Field>
        <Button type="submit" className="w-full fadeInUp" style={{ animationDelay: "400ms" }} disabled={isDisabled || !authLoaded || !formValid}>
          Create account
        </Button>
      </FieldGroup>
    </form>
  );
}

type SignInFormProps = {
  redirectUrl: string;
  globalLoading: boolean;
  saveLoading: boolean;
  setSaveLoading: (v: boolean) => void;
  onScreenChange: (screen: "signin" | "verify") => void;
  onEmailChange: (email: string) => void;
};

export function SignInForm({
  redirectUrl,
  globalLoading,
  saveLoading,
  setSaveLoading,
  onScreenChange,
  onEmailChange,
}: SignInFormProps) {
  const clerk = useClerk();
  const [formValid, setFormValid] = useState(false);
  const [account, setAccount] = useState({ email: "", password: "" });
  const isDisabled = saveLoading || globalLoading;
  const authLoaded = clerk.loaded && !!clerk.client;

  const update = (key: keyof typeof account, value: string) => {
    const next = { ...account, [key]: value };
    setAccount(next);
    setFormValid(next.email.includes("@") && next.password.length > 0);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDisabled) return;
    if (!clerk.loaded || !clerk.client) return;
    setSaveLoading(true);
    try {
      const result = await clerk.client.signIn.create({
        identifier: account.email,
        password: account.password,
      });

      if (result.status === "complete" && result.createdSessionId) {
        await clerk.setActive({ session: result.createdSessionId, redirectUrl });
        return;
      }

      if (result.status === "needs_second_factor") {
        onEmailChange(account.email);
        onScreenChange("verify");
        toast.success("Enter your two-factor code");
        return;
      }

      toast.error("Sign in did not finish. Try again.");
    } catch (err) {
      toast.error(firstClerkError(err) ?? "Invalid email or password");
    } finally {
      setSaveLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full">
      <FieldGroup>
        <Field className="fadeInUp" style={{ animationDelay: "0ms" }}>
          <FieldLabel htmlFor="signin-email">Email</FieldLabel>
          <Input
            id="signin-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={account.email}
            onChange={(event) => update("email", event.target.value)}
            disabled={isDisabled}
            required
          />
        </Field>
        <Field className="fadeInUp" style={{ animationDelay: "100ms" }}>
          <FieldLabel htmlFor="signin-password">Password</FieldLabel>
          <Input
            id="signin-password"
            type="password"
            autoComplete="current-password"
            value={account.password}
            onChange={(event) => update("password", event.target.value)}
            disabled={isDisabled}
            required
          />
        </Field>
        <Button type="submit" className="w-full fadeInUp" style={{ animationDelay: "200ms" }} disabled={isDisabled || !authLoaded || !formValid}>
          Sign in
        </Button>
      </FieldGroup>
    </form>
  );
}

type VerifyFormProps = {
  email: string;
  mode: "signup" | "signin";
  redirectUrl: string;
  globalLoading: boolean;
  saveLoading: boolean;
  setSaveLoading: (v: boolean) => void;
  onBack: () => void;
};

export function VerifyForm({ email, mode, redirectUrl, globalLoading, saveLoading, setSaveLoading, onBack }: VerifyFormProps) {
  const clerk = useClerk();
  const [code, setCode] = useState("");
  const [resending, setResending] = useState(false);
  const isDisabled = saveLoading || globalLoading;
  const authLoaded = clerk.loaded && !!clerk.client;

  const verify = async (value: string) => {
    if (isDisabled || value.length !== AUTH_CODE_LENGTH) return;
    if (!clerk.loaded || !clerk.client) return;
    setSaveLoading(true);
    try {
      if (mode === "signup") {
        const result = await clerk.client.signUp.attemptEmailAddressVerification({ code: value });
        if (result.status !== "complete" || !result.createdSessionId) {
          toast.error("Verification failed. Try again.");
          return;
        }
        await clerk.setActive({ session: result.createdSessionId, redirectUrl });
        return;
      }

      const result = await clerk.client.signIn.attemptSecondFactor({ strategy: "email_code", code: value });
      if (result.status !== "complete" || !result.createdSessionId) {
        toast.error("Invalid code");
        return;
      }
      await clerk.setActive({ session: result.createdSessionId, redirectUrl });
    } catch (err) {
      toast.error(firstClerkError(err) ?? "Invalid code");
    } finally {
      setSaveLoading(false);
    }
  };

  const handleResend = async () => {
    if (!clerk.loaded || !clerk.client) return;
    setResending(true);
    try {
      if (mode === "signup") {
        await clerk.client.signUp.prepareEmailAddressVerification({ strategy: "email_code" });
        toast.success("Code resent");
      }
    } catch (err) {
      toast.error(firstClerkError(err) ?? "Failed to resend the code");
    } finally {
      setResending(false);
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void verify(code);
      }}
      className="flex w-full flex-col items-center gap-5"
    >
      <p className="text-center text-sm">
        <span className="text-muted-foreground">
          {mode === "signup" ? "Verification code sent to" : "Two-factor code for"}
        </span>
        <br />
        {email}
      </p>

      <InputOTP maxLength={AUTH_CODE_LENGTH} value={code} onChange={setCode} disabled={isDisabled} autoFocus>
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
          <InputOTPSlot index={2} />
          <InputOTPSlot index={3} />
          <InputOTPSlot index={4} />
          <InputOTPSlot index={5} />
        </InputOTPGroup>
      </InputOTP>

      <div className="flex w-full flex-col gap-2">
        <Button type="submit" className="w-full" disabled={isDisabled || !authLoaded || code.length !== AUTH_CODE_LENGTH}>
          Verify code
        </Button>
        {mode === "signup" && (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            disabled={isDisabled || !authLoaded || resending}
            onClick={handleResend}
          >
            Resend code
          </Button>
        )}
      </div>

      <Button type="button" variant="link" onClick={onBack} disabled={isDisabled}>
        {mode === "signup" ? "Change email" : "Back to sign in"}
      </Button>
    </form>
  );
}
