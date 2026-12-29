"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import type { User } from "@/lib/entity";
import { cn } from "@/lib/utils";

type UserAvatarProps = {
  user: Pick<User, "name" | "avatar_url"> | null;
  size?: "default" | "sm" | "xs" | "lg";
  loading?: boolean;
};

const avatarSizeClass = {
  xs: "size-4",
  sm: "size-6",
  default: "size-8",
  lg: "size-12",
};

export function UserAvatar({ user, size = "default", loading = false }: UserAvatarProps) {
  if (loading) {
    return <Skeleton className={cn("shrink-0 rounded-full", avatarSizeClass[size])} />;
  }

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
