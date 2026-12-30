"use client";

import { useRef, useState } from "react";
import { useDashboard } from "@/components/context/dashboard-provider";
import SaveDetailsPopup from "@/components/shared/save-details-popup";
import SettingRow from "@/components/shared/setting-row";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getErrorMessage } from "@/lib/errors";
import { USER_NAME_MAX, USER_NAME_MIN } from "@/lib/limits";
import { userService } from "@/lib/services/user";
import { cn } from "@/lib/utils";
import ScrollToTop from "@/components/shared/scrollToTop";
import UserSettingsLoading from "./loading";

export default function UserSettingsPage() {
  const { currentUser, setCurrentUser, logout } = useDashboard();
  const user = currentUser?.user ?? null;
  const [name, setName] = useState<string | null>(null);
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const [saveLoading, setSaveLoading] = useState(false);

  if (!user) {
    return (
      <>
        <ScrollToTop />
        <UserSettingsLoading />
      </>
    );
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
      if (currentUser) {
        setCurrentUser({ ...currentUser, user: updated });
      }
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
      <SettingRow
        title="Profile picture"
        description="Looks nice on dashboard :)"
        stackOnMobile={false}
      >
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
      </SettingRow>

      <div className="border-t w-full" />

      <SettingRow
        title="Name"
        description="This is the name shown across the dashboard"
      >
        <Input
          className="md:w-60"
          id="user-name"
          autoComplete="name"
          placeholder="your name"
          value={displayName}
          onChange={(event) => setName(event.target.value)}
          disabled={saveLoading}
        />
      </SettingRow>

      <div className="border-t w-full" />

      <SettingRow
        title="Email"
        description="Your account email address"
      >
        <Input className="md:w-60" id="user-email" value={user.email} disabled />
      </SettingRow>

      <div className="border-t w-full" />

      <SettingRow
        title="Log out"
        description="Sign out of your account on this device"
      >
        <Button
          type="button"
          variant="destructive"
          onClick={() => void logout()}
        >
          Log out
        </Button>
      </SettingRow>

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
