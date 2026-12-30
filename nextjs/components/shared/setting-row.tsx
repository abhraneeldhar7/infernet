import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type SettingRowProps = {
  title: string;
  description: string;
  children?: ReactNode;
  stackOnMobile?: boolean;
  className?: string;
};

export default function SettingRow({
  title,
  description,
  children,
  stackOnMobile = true,
  className,
}: SettingRowProps) {
  return (
    <div className={cn("flex gap-4", stackOnMobile && "flex-col md:flex-row", className)}>
      <div className="flex-1 space-y-0.5">
        <p className="font-medium">{title}</p>
        <p className="text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}
