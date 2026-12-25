"use client";

import { useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";

import { useUserProvider } from "@/components/providers/user-provider";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getErrorMessage } from "@/lib/errors";
import { USER_NAME_MAX, USER_NAME_MIN } from "@/lib/limits";
import type { User } from "@/lib/entity";
import { userService } from "@/lib/services/user";

export default function UserSettingsScreen() {
  const { user, setUser, logout } = useUserProvider();
  const [initialUserDetails, setInitialUserDetails] = useState<User | null>(user);
  const [userDetails, setUserDetails] = useState<User | null>(user);
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(false);

  if (!user || !userDetails || !initialUserDetails) {
    return null;
  }

  const hasChanges =
    userDetails.name !== initialUserDetails.name || image !== null;

  const avatarSrc = image ? URL.createObjectURL(image) : userDetails.avatar_url;

  const handleReset = () => {
    setUserDetails(initialUserDetails);
    setImage(null);
    setError(null);
    if (fileInput.current) {
      fileInput.current.value = "";
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading || !hasChanges) return;
    setError(null);
    const trimmed = userDetails.name.trim();
    if (trimmed.length < USER_NAME_MIN || trimmed.length > USER_NAME_MAX) {
      setError(`Name must be between ${USER_NAME_MIN} and ${USER_NAME_MAX} characters`);
      return;
    }
    setLoading(true);
    try {
      const updated = await userService.update({
        name: trimmed,
        image: image ?? undefined,
      });
      setUserDetails(updated);
      setInitialUserDetails(updated);
      setUser(updated);
      setImage(null);
      if (fileInput.current) {
        fileInput.current.value = "";
      }
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to update your details"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="px-5 w-full">
      <div className="max-w-[450px] w-full flex flex-col">
        <div className="py-5">
          <Link href="/dashboard">
            <Button type="button" variant="ghost">
              <ArrowLeftIcon />
              Dashboard
            </Button>
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="w-full space-y-5">
          <div>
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
                className="w-25 h-25 cursor-pointer rounded-md bg-muted shadow-md"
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

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="user-name">Name</FieldLabel>
              <Input
                id="user-name"
                autoComplete="name"
                placeholder="your name"
                value={userDetails.name}
                onChange={(event) =>
                  setUserDetails((prev) =>
                    prev ? { ...prev, name: event.target.value } : prev,
                  )
                }
                disabled={loading}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="user-email">Email</FieldLabel>
              <Input id="user-email" value={userDetails.email} disabled />
            </Field>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={handleReset}
                disabled={!hasChanges || loading}
              >
                Reset
              </Button>
              <Button type="submit" loading={loading} disabled={!hasChanges}>
                Save
              </Button>
            </div>
            {error && <p className="text-sm text-[red]">{error}</p>}
          </FieldGroup>
        </form>

        <div className="mt-10 pb-5">
          <Button
            type="button"
            variant="destructive"
            onClick={() => void logout()}
          >
            Logout
          </Button>
        </div>
      </div>
    </div>
  );
}
