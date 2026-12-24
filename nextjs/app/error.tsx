"use client";

import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/errors";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center px-5">
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="text-sm text-muted-foreground">{getErrorMessage(error)}</p>
        <Button size="sm" onClick={reset}>
          Try again
        </Button>
      </div>
    </div>
  );
}
