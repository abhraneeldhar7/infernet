"use client";

import Image from "next/image";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type WorkspaceLogoProps = {
  workspaceId: string;
  logoUrl: string | null;
  size?: "default" | "sm" | "xs" | "lg";
  className?: string;
  onClick?: () => void;
  loading?: boolean;
};

const logoSizeClass = {
  xs: "size-4",
  sm: "size-6",
  default: "size-8",
  lg: "size-12",
};

export function WorkspaceLogo({
  workspaceId,
  logoUrl,
  size = "default",
  className,
  onClick,
  loading = false,
}: WorkspaceLogoProps) {
  if (loading) {
    return <Skeleton className={cn("shrink-0 rounded-xs", logoSizeClass[size], className)} />;
  }

  return (
    <Image
      src={logoUrl ?? `/api/workspace-logo/${workspaceId}`}
      alt=""
      width={100}
      height={100}
      onClick={onClick}
      className={cn(
        "shrink-0 object-cover rounded-xs",
        logoSizeClass[size],
        className,
      )}
    />
  );
}
