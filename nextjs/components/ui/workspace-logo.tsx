"use client";

import Image from "next/image";

import { cn } from "@/lib/utils";

type WorkspaceLogoProps = {
  workspaceId: string;
  logoUrl: string | null;
  size?: "default" | "sm" | "xs" | "lg";
  className?: string;
  onClick?: () => void;
};

export function WorkspaceLogo({
  workspaceId,
  logoUrl,
  size = "default",
  className,
  onClick,
}: WorkspaceLogoProps) {

  return (
    <Image
      src={logoUrl ?? `/api/workspace-logo/${workspaceId}`}
      alt=""
      width={100}
      height={100}
      unoptimized
      onClick={onClick}
      className={cn(
        "shrink-0 object-cover rounded-xs",
        size === "xs" ? "size-4" : size === "sm" ? "size-6" : size === "lg" ? "size-12" : "size-8",
        className,
      )}
    />
  );
}
