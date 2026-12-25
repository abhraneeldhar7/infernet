"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ellipsis } from "lucide-react";

import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getErrorMessage } from "@/lib/errors";
import type { WorkspaceMemberRole } from "@/lib/entity";
import type { WorkspaceMemberDetails } from "@/lib/services/workspace";
import { workspaceService } from "@/lib/services/workspace";
import { timeAgo } from "@/lib/utils";

const ROLES: WorkspaceMemberRole[] = ["owner", "admin", "member"];

type MembersScreenProps = {
  workspaceId: string;
  currentUserId: string;
  members: WorkspaceMemberDetails[];
};

export default function MembersScreen({
  workspaceId,
  currentUserId,
  members,
}: MembersScreenProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const handleRoleChange = async (userId: string, role: WorkspaceMemberRole) => {
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      await workspaceService.updateMemberRole(workspaceId, userId, role);
      router.refresh();
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to update role"));
    } finally {
      setPending(false);
    }
  };

  const handleRemove = async (userId: string) => {
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      await workspaceService.removeMember(workspaceId, userId);
      router.refresh();
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to remove member"));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      <div className="space-y-3">
        {members.map((member) => (
          <div
            key={member.user.user_id}
            className="flex items-center justify-between gap-3"
          >
            <div className="flex min-w-0 items-center gap-3">
              <UserAvatar user={member.user} />
              <div className="min-w-0">
                <p className="truncate text-sm">{member.user.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {member.user.email}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-4">
              <span className="text-sm capitalize">{member.role}</span>
              <span className="text-xs text-muted-foreground">
                {timeAgo(member.created_at)}
              </span>
              {member.user.user_id !== currentUserId && (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={<Button type="button" variant="ghost" size="icon-sm" />}
                  >
                    <Ellipsis />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger>Change role</DropdownMenuSubTrigger>
                      <DropdownMenuSubContent>
                        {ROLES.filter((role) => role !== member.role).map((role) => (
                          <DropdownMenuItem
                            key={role}
                            onClick={() =>
                              void handleRoleChange(member.user.user_id, role)
                            }
                          >
                            <span className="capitalize">{role}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => void handleRemove(member.user.user_id)}
                    >
                      Remove
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>
        ))}
      </div>
      {error && <p className="text-sm text-[red]">{error}</p>}
    </div>
  );
}
