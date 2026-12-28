"use client";

import Image from "next/image";

import { providerCatalog, type ProviderCatalogKey } from "@/lib/providers-catalog";
import { cn } from "@/lib/utils";

type ProviderLogoProps = {
  providerKey: string;
  size?: "xs" | "default" | "sm" | "lg";
  className?: string;
  onClick?: () => void;
};

export function ProviderLogo({
  providerKey,
  size = "default",
  className,
  onClick,
}: ProviderLogoProps) {
  const logo = providerCatalog[providerKey as ProviderCatalogKey]?.image;
  if (!logo) return null;

  return (
    <Image
      src={logo.url}
      alt=""
      width={100}
      height={100}
      onClick={onClick}
      className={cn(
        "shrink-0 object-contain",
        size === "xs" ? "size-4" : size === "sm" ? "size-6" : size === "lg" ? "size-12" : "size-8",
        logo.light_invert && "invert dark:invert-0",
        logo.dark_invert && "invert-0 dark:invert",
        className,
      )}
    />
  );
}
