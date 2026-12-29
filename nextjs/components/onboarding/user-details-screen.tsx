"use client";

import { useRef, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import Image from "next/image";
import { useAuth } from "@clerk/nextjs";

import { providerService } from "@/lib/services/provider";
import type { ProviderInfo, UserProviderDetails } from "@/lib/services/provider";
import { userService } from "@/lib/services/user";

import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getErrorMessage } from "@/lib/errors";
import { USER_NAME_MAX, USER_NAME_MIN } from "@/lib/limits";
import type { User, Workspace } from "@/lib/entity";

type UserDetailsScreenProps = {
  user: User;
  activeWorkspace: Workspace;
  setUser: (user: User) => void;
  setWorkspaceProviderCatalog: Dispatch<SetStateAction<ProviderInfo[]>>;
  setConnectedWorkspaceCatalog: Dispatch<SetStateAction<UserProviderDetails[]>>;
  setOnboardingScreen: (screen: "user-details" | "connect-provider" | "create-card") => void;
};

export function UserDetailsScreen({
  user,
  activeWorkspace,
  setUser,
  setWorkspaceProviderCatalog,
  setConnectedWorkspaceCatalog,
  setOnboardingScreen,
}: UserDetailsScreenProps) {
  const { getToken } = useAuth();
  const [name, setName] = useState(user.name);
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saveLoading) return;
    setError(null);
    const trimmed = name.trim();
    if (trimmed.length < USER_NAME_MIN || trimmed.length > USER_NAME_MAX) {
      setError(`Name must be between ${USER_NAME_MIN} and ${USER_NAME_MAX} characters`);
      return;
    }
    setSaveLoading(true);
    try {
      await getToken({ skipCache: true });
      const updatedUser = await userService.update({ name: trimmed, image: image ?? undefined });
      setUser(updatedUser);
      const [workspaceProviderCatalog, connectedWorkspaceCatalog] = await Promise.all([
        providerService.catalogue(),
        providerService.list(activeWorkspace.workspace_id),
      ]);
      setWorkspaceProviderCatalog(workspaceProviderCatalog);
      setConnectedWorkspaceCatalog(connectedWorkspaceCatalog);
      setOnboardingScreen("connect-provider");
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to update your name"));
    } finally {
      setSaveLoading(false);
    }
  };

  const avatarSrc = image ? URL.createObjectURL(image) : user.avatar_url;

  return (
    <div className="w-full flex flex-col gap-5 pt-40">
      <div className="space-y-2.5">
        <div className="flex justify-between items-end w-full">
          <p className="text-xl fadeInUp leading-none">Welcome</p>
          <div className="fadeInUp flex justify-center" style={{ animationDelay: "150ms" }}>
            {avatarSrc ? (
              <Image
                src={avatarSrc}
                alt="Profile picture"
                width={500}
                height={500}
                onClick={saveLoading ? undefined : () => fileInput.current?.click()}
                className="w-25 h-25 rounded-md object-cover shadow-md"
              />
            ) : (
              <button
                type="button"
                aria-label="Pick a profile picture"
                disabled={saveLoading}
                onClick={() => fileInput.current?.click()}
                className="size-24 rounded-full bg-muted"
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
          {name}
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
              disabled={saveLoading}
              autoFocus
            />
          </Field>

          <div className="space-y-3 w-full">
          <Button type="submit" size="lg" className="w-full fadeInUp" style={{ animationDelay: "200ms" }} loading={saveLoading}>
            Continue
          </Button>
            {error && <p className="text-sm text-[red]">{error}</p>}
          </div>
        </FieldGroup>
      </form>
    </div>
  );
}
