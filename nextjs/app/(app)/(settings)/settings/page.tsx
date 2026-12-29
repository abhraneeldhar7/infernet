"use client";

import { useRef, useState } from "react";
import { useDashboard } from "@/components/context/dashboard-provider";
import SaveDetailsPopup from "@/components/shared/save-details-popup";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getErrorMessage } from "@/lib/errors";
import { USER_NAME_MAX, USER_NAME_MIN } from "@/lib/limits";
import { userService } from "@/lib/services/user";
import { cn } from "@/lib/utils";
import UserSettingsLoading from "./loading";

export default function UserSettingsPage() {
  const { user, setUser, logout } = useDashboard();
  const [name, setName] = useState<string | null>(null);
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const [saveLoading, setSaveLoading] = useState(false);

  if (!user) {
    return <UserSettingsLoading />;
  }

  const displayName = name ?? user.name;
  const hasChanges = (name !== null && name !== user.name) || image !== null;

  const handleReset = () => {
    setName(null);
    setImage(null);
    setError(null);
    if (fileInput.current) {
      fileInput.current.value = "";
    }
  };

  const handleSave = async () => {
    if (saveLoading || !hasChanges) return;
    setError(null);
    const trimmed = displayName.trim();
    if (trimmed.length < USER_NAME_MIN || trimmed.length > USER_NAME_MAX) {
      setError(`Name must be between ${USER_NAME_MIN} and ${USER_NAME_MAX} characters`);
      return;
    }
    setSaveLoading(true);
    try {
      const updated = await userService.update({
        name: trimmed,
        image: image ?? undefined,
      });
      setUser(updated);
      setName(null);
      setImage(null);
      if (fileInput.current) {
        fileInput.current.value = "";
      }
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to update your details"));
    } finally {
      setSaveLoading(false);
    }
  };

  return (
    <div className="content-max mx-auto w-full space-y-8 flex flex-col gap-2 pt-5">
      <div className="flex">
        <div className="flex-1">
          <p className="font-medium">Profile picture</p>
          <p className="text-muted-foreground">Looks nice on dashboard :)</p>
        </div>
        <button
          type="button"
          aria-label="Pick a profile picture"
          disabled={saveLoading}
          onClick={() => fileInput.current?.click()}
          className={cn(
            "shrink-0 rounded-full shadow-md",
            !saveLoading && "cursor-pointer",
          )}
        >
          <UserAvatar
            user={{ name: displayName, avatar_url: image ? URL.createObjectURL(image) : user.avatar_url ?? null }}
            size="lg"
          />
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="hidden"
          disabled={saveLoading}
          onChange={(event) => setImage(event.target.files?.[0] ?? null)}
        />
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Name</p>
          <p className="text-muted-foreground">This is the name shown across the dashboard</p>
        </div>
        <Input
          className="md:w-60"
          id="user-name"
          autoComplete="name"
          placeholder="your name"
          value={displayName}
          onChange={(event) => setName(event.target.value)}
          disabled={saveLoading}
        />
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Email</p>
          <p className="text-muted-foreground">Your account email address</p>
        </div>
        <Input className="md:w-60" id="user-email" value={user.email} disabled />
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Log out</p>
          <p className="text-muted-foreground">Sign out of your account on this device</p>
        </div>
        <Button
          type="button"
          variant="destructive"
          onClick={() => void logout()}
        >
          Log out
        </Button>
      </div>

      <SaveDetailsPopup
        visible={hasChanges}
        saveLoading={saveLoading}
        onCancel={handleReset}
        onSave={() => void handleSave()}
      />

      {error && <p className="text-sm text-[red]">{error}</p>}
    </div>
  );
}
