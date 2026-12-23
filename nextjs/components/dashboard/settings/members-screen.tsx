"use client";

import { useState } from "react";
import { Ellipsis } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import type {
  WorkspaceMemberDetails,
  WorkspaceMemberRole,
} from "@/lib/schema";
import { workspaceService } from "@/lib/services/workspace";
import { timeAgo } from "@/lib/utils";

const ROLES: WorkspaceMemberRole[] = ["owner", "admin", "member"];

function initials(name: string) {
  if (!name) return "?";
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

type MembersScreenProps = {
  workspaceId: string;
  initialMembers: WorkspaceMemberDetails[];
  currentUserId: string;
};

export default function MembersScreen({
  workspaceId,
  initialMembers,
  currentUserId,
}: MembersScreenProps) {
  const [members, setMembers] = useState(initialMembers);
  const [error, setError] = useState<string | null>(null);

  const handleRoleChange = async (userId: string, role: WorkspaceMemberRole) => {
    setError(null);
    try {
      const updated = await workspaceService.updateMemberRole(workspaceId, userId, role);
      setMembers((prev) =>
        prev.map((member) =>
          member.user.user_id === userId ? { ...member, role: updated.role } : member,
        ),
      );
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to update role"));
    }
  };

  const handleRemove = async (userId: string) => {
    setError(null);
    try {
      await workspaceService.removeMember(workspaceId, userId);
      setMembers((prev) => prev.filter((member) => member.user.user_id !== userId));
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to remove member"));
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
              <Avatar>
                {member.user.avatar_url && (
                  <AvatarImage src={member.user.avatar_url} alt={member.user.name} />
                )}
                <AvatarFallback>{initials(member.user.name)}</AvatarFallback>
              </Avatar>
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
                {timeAgo(member.updated_at)}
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
