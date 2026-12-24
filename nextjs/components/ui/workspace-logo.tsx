"use client";

import Image from "next/image";

import { cn } from "@/lib/utils";

type WorkspaceLogoProps = {
  workspaceId: string;
  logoUrl: string | null;
  size?: "default" | "sm";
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
  const dimension = size === "sm" ? 24 : 32;

  return (
    <Image
      src={logoUrl ?? `/api/workspace-logo/${workspaceId}`}
      alt=""
      width={dimension}
      height={dimension}
      unoptimized
      onClick={onClick}
      className={cn(
        "shrink-0 object-cover rounded-xs",
        size === "sm" ? "size-6" : "size-8",
        className,
      )}
    />
  );
}
