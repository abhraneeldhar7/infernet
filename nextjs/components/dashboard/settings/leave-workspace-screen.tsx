"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";

import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/errors";
import { workspaceService } from "@/lib/services/workspace";

type LeaveWorkspaceScreenProps = {
  workspaceId: string;
};

export default function LeaveWorkspaceScreen({
  workspaceId,
}: LeaveWorkspaceScreenProps) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLeave = async () => {
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      await workspaceService.leave(workspaceId);
      await getToken({ skipCache: true });
      router.push("/dashboard");
      router.refresh();
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to leave workspace"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      <p className="text-sm">Do you want to leave this workspace?</p>
      <Button type="button" loading={loading} onClick={() => void handleLeave()}>
        Leave
      </Button>
      {error && <p className="text-sm text-[red]">{error}</p>}
    </div>
  );
}
