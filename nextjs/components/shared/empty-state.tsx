import { AppLogo } from "@/components/shared/app-logo";
import { cn } from "cn";

type EmptyStateProps = {
  className?: string
  msg: string;
};

export default function EmptyState({ className, msg }: EmptyStateProps) {
  return (
    <div className={cn("w-full flex flex-col items-center gap-2 justify-center p-5", className)}>
      <AppLogo className="w-12 opacity-10" />
      <p className="text-xs text-muted-foreground">{msg}</p>
    </div>
  );
}
