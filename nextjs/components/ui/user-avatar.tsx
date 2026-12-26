"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { User } from "@/lib/entity";

type UserAvatarProps = {
  user: Pick<User, "name" | "avatar_url"> | null;
  size?: "default" | "sm" | "xs" | "lg";
};

export function UserAvatar({ user, size = "default" }: UserAvatarProps) {
  const name = user?.name ?? "";
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <Avatar size={size} className="shrink-0">
      {user?.avatar_url && <AvatarImage src={user.avatar_url} alt={name} />}
      <AvatarFallback>{initials}</AvatarFallback>
    </Avatar>
  );
}
