"use client";

import { useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { updateProfileAction } from "@/features/onboarding/actions";
import { onboardingHref } from "@/features/onboarding/steps";
import { getErrorMessage } from "@/lib/errors";
import { USER_NAME_MAX, USER_NAME_MIN } from "@/lib/limits";
import type { User } from "@/lib/schema";

type UserDetailsProps = {
  user: User;
  redirectUrl: string;
};

export function UserDetails({ user, redirectUrl }: UserDetailsProps) {
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;
    setError(null);
    const trimmed = name.trim();
    if (trimmed.length < USER_NAME_MIN || trimmed.length > USER_NAME_MAX) {
      setError(`Name must be between ${USER_NAME_MIN} and ${USER_NAME_MAX} characters`);
      return;
    }
    setLoading(true);
    try {
      const form = new FormData();
      form.set("name", trimmed);
      if (image) {
        form.set("image", image);
      }
      const result = await updateProfileAction(form);
      if (!result.ok) {
        setError(result.error);
        setLoading(false);
        return;
      }
      router.push(onboardingHref("connect-provider", redirectUrl));
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to update your name"));
      setLoading(false);
    }
  };

  const avatarSrc = image ? URL.createObjectURL(image) : user.avatar_url;

  return (
    <div className="w-full flex flex-col gap-5">

      <div className="space-y-2.5">
        <div className="flex justify-between items-end w-full">
          <p className="text-xl fadeInUp leading-none">
            Welcome
          </p>
          <div className="fadeInUp flex justify-center" style={{ animationDelay: "150ms" }}>
            {avatarSrc ? (
              <Image
                src={avatarSrc}
                alt="Profile picture"
                width={500}
                height={500}
                unoptimized
                onClick={() => fileInput.current?.click()}
                className="w-25 h-25 cursor-pointer rounded-md object-cover shadow-md"
              />
            ) : (
              <button
                type="button"
                aria-label="Pick a profile picture"
                onClick={() => fileInput.current?.click()}
                className="size-24 cursor-pointer rounded-full bg-muted"
              />
            )}
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => setImage(event.target.files?.[0] ?? null)}
            />
          </div>
        </div>
        <p className="fadeInUp text-2xl leading-none truncate" style={{ animationDelay: "100ms" }}>
          {user.name}
        </p>
      </div>



      <form onSubmit={handleSubmit} className="w-full">
        <FieldGroup>
          <Field className="fadeInUp" style={{ animationDelay: "100ms" }}>
            <FieldLabel htmlFor="onboarding-name">Name</FieldLabel>
            <Input
              id="onboarding-name"
              autoComplete="name"
              placeholder="your name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={loading}
              autoFocus
            />
            {error && <p className="text-sm text-[red]">{error}</p>}
          </Field>

          <Button type="submit" size="lg" className="w-full fadeInUp" style={{ animationDelay: "200ms" }} loading={loading}>
            Continue
          </Button>
        </FieldGroup>
      </form>
    </div>
  );
}
