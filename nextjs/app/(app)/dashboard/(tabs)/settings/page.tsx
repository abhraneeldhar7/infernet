"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Ellipsis } from "lucide-react";

import { useDashboard } from "@/components/context/dashboard-provider";
import SaveDetailsPopup from "@/components/shared/save-details-popup";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { WorkspaceLogo } from "@/components/ui/workspace-logo";
import { getErrorMessage } from "@/lib/errors";
import { WORKSPACE_NAME_MAX, WORKSPACE_NAME_MIN } from "@/lib/limits";
import { can } from "@/lib/permissions";
import type { User, Workspace, WorkspaceMemberRole } from "@/lib/entity";
import { workspaceService } from "@/lib/services/workspace";
import { cn, timeAgo } from "@/lib/utils";
import WorkspaceSettingsLoading from "./loading";

const ROLES: WorkspaceMemberRole[] = ["owner", "admin", "member"];

function RemoveMemberDialog({
  open,
  onOpenChange,
  target,
  workspaceId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: User | null;
  workspaceId: string;
}) {
  const { getMembersCache, upsertMembers } = useDashboard();
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removePending, setRemovePending] = useState(false);

  const handleConfirmRemove = async () => {
    if (!target || removePending) return;
    const userId = target.user_id;
    setRemoveError(null);
    setRemovePending(true);
    try {
      await workspaceService.removeMember(workspaceId, userId);
      const current = getMembersCache(workspaceId) ?? [];
      upsertMembers(
        workspaceId,
        current.filter((member) => member.user_id !== userId),
      );
      onOpenChange(false);
    } catch (caught) {
      setRemoveError(getErrorMessage(caught, "Failed to remove member"));
    } finally {
      setRemovePending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={!removePending}>
        <DialogHeader>
          <DialogTitle>Remove member?</DialogTitle>
          <DialogDescription>
            This removes them from the workspace and revokes their access.
          </DialogDescription>
        </DialogHeader>
        {target && (
          <div className="flex min-w-0 items-center gap-3">
            <UserAvatar user={target} />
            <div className="min-w-0 w-40">
              <p className="truncate text-sm">{target.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {target.email}
              </p>
            </div>
          </div>
        )}
        {removeError && <p className="text-sm text-[red]">{removeError}</p>}
        <DialogFooter>
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={removePending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            loading={removePending}
            disabled={removePending}
            onClick={() => void handleConfirmRemove()}
          >
            Remove
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddMemberDialog({
  open,
  onOpenChange,
  workspaceId,
  currentUserId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  currentUserId: string;
}) {
  const { getMembersCache, upsertMembers } = useDashboard();
  const membersList = getMembersCache(workspaceId) ?? [];
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [searching, setSearching] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<User | null>(null);
  const [removePending, setRemovePending] = useState(false);

  useEffect(() => {
    if (!open) return;
    const query = searchQuery.trim();
    if (query.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void workspaceService
        .searchUsers(query)
        .then((users) => {
          if (cancelled) return;
          setSearchResults(users);
        })
        .catch((caught) => {
          if (cancelled) return;
          setDialogError(getErrorMessage(caught, "Failed to search users"));
          setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, searchQuery]);

  const closeDialog = () => {
    setSearchQuery("");
    setSearchResults([]);
    setSearching(false);
    setDialogError(null);
    setPendingUserId(null);
    setRemoveTarget(null);
    setRemovePending(false);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setSearchResults([]);
    setDialogError(null);
    setSearching(value.trim().length >= 2);
  };

  const handleAddMember = async (target: User, role: WorkspaceMemberRole) => {
    if (pendingUserId) return;
    setDialogError(null);
    setPendingUserId(target.user_id);
    try {
      const added = await workspaceService.addMember(
        workspaceId,
        target.user_id,
        role,
      );
      const current = getMembersCache(workspaceId) ?? [];
      if (current.some((member) => member.user_id === added.user_id)) {
        upsertMembers(
          workspaceId,
          current.map((member) =>
            member.user_id === added.user_id ? added : member,
          ),
        );
      } else {
        upsertMembers(workspaceId, [...current, added]);
      }
    } catch (caught) {
      setDialogError(getErrorMessage(caught, "Failed to add member"));
    } finally {
      setPendingUserId(null);
    }
  };

  const handleRoleChange = async (
    userId: string,
    role: WorkspaceMemberRole,
  ) => {
    if (pendingUserId !== null) return;
    setDialogError(null);
    setPendingUserId(userId);
    try {
      const updated = await workspaceService.updateMemberRole(
        workspaceId,
        userId,
        role,
      );
      const current = getMembersCache(workspaceId) ?? [];
      upsertMembers(
        workspaceId,
        current.map((member) =>
          member.user_id === userId ? { ...member, ...updated } : member,
        ),
      );
    } catch (caught) {
      setDialogError(getErrorMessage(caught, "Failed to update role"));
    } finally {
      setPendingUserId(null);
    }
  };

  const visibleResults = searchResults.filter(
    (result) => result.user_id !== currentUserId,
  );

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (next) {
            setDialogError(null);
          } else {
            closeDialog();
          }
          onOpenChange(next);
        }}
      >
        <DialogContent className="pb-5">
          <DialogHeader>
            <DialogTitle>Add member</DialogTitle>
            <DialogDescription>
              Search for people by name or email to add them to this workspace.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <Input
              autoFocus
              placeholder="Search by name or email"
              value={searchQuery}
              onChange={(event) => handleSearchChange(event.target.value)}
            />
            {dialogError && <p className="text-sm text-[red]">{dialogError}</p>}
            {searching ? (
              <div className="flex justify-center py-2">
                <Spinner />
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {visibleResults.map((result) => {
                  const existingMember = membersList.find(
                    (member) => member.user_id === result.user_id,
                  );
                  const pending = pendingUserId === result.user_id;
                  return (
                    <div
                      key={result.user_id}
                      className="flex items-center justify-between gap-2"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <UserAvatar user={result} />
                        <div className="min-w-0 w-40">
                          <p className="truncate text-sm">{result.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {result.email}
                          </p>
                        </div>
                      </div>
                      {existingMember ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            disabled={pendingUserId !== null}
                            render={
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                loading={pending}
                              />
                            }
                          >
                            <span className="capitalize">{existingMember.role}</span>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {ROLES.filter((role) => role !== existingMember.role).map(
                              (role) => (
                                <DropdownMenuItem
                                  key={role}
                                  onClick={() =>
                                    void handleRoleChange(result.user_id, role)
                                  }
                                >
                                  <span className="capitalize">{role}</span>
                                </DropdownMenuItem>
                              ),
                            )}
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => {
                                setRemoveTarget(result);
                              }}
                            >
                              Remove
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            disabled={pendingUserId !== null}
                            render={
                              <Button
                                type="button"
                                size="sm"
                                loading={pending}
                              />
                            }
                          >
                            Add
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {ROLES.map((role) => (
                              <DropdownMenuItem
                                key={role}
                                onClick={() => void handleAddMember(result, role)}
                              >
                                <span className="capitalize">{role}</span>
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <RemoveMemberDialog
        open={removeTarget !== null}
        onOpenChange={(next) => {
          if (removePending) return;
          if (!next) {
            setRemoveTarget(null);
          }
        }}
        target={removeTarget}
        workspaceId={workspaceId}
      />
    </>
  );
}

function BurnDataDialog({
  open,
  onOpenChange,
  workspaceId,
  disabled,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  disabled?: boolean;
}) {
  const { clearWorkspaceCache } = useDashboard();
  const [burnError, setBurnError] = useState<string | null>(null);
  const [burnLoading, setBurnLoading] = useState(false);
  const [burnData, setBurnData] = useState({
    cards: false,
    usage: false,
    providers: false,
  });

  const hasBurnSelection = burnData.cards || burnData.usage || burnData.providers;

  const handleBurn = async () => {
    if (burnLoading || !hasBurnSelection || disabled) return;
    setBurnError(null);
    setBurnLoading(true);
    try {
      await workspaceService.purge(workspaceId, burnData);
      clearWorkspaceCache();
      onOpenChange(false);
      setBurnData({ cards: false, usage: false, providers: false });
    } catch (caught) {
      setBurnError(getErrorMessage(caught, "Failed to burn data"));
    } finally {
      setBurnLoading(false);
    }
  };

  const handleOpenChange = (next: boolean) => {
    if (burnLoading) return;
    setBurnError(null);
    if (!next) {
      setBurnData({ cards: false, usage: false, providers: false });
    }
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton={!burnLoading}>
        <DialogHeader>
          <DialogTitle>Burn workspace data</DialogTitle>
          <DialogDescription>
            Select the data you want to permanently delete from this workspace.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor="burn-cards">Cards data</FieldLabel>
            <Switch
              id="burn-cards"
              checked={burnData.cards}
              onCheckedChange={(checked) =>
                setBurnData((prev) => ({ ...prev, cards: checked }))
              }
              disabled={burnLoading}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor="burn-usage">Usage data</FieldLabel>
            <Switch
              id="burn-usage"
              checked={burnData.usage}
              onCheckedChange={(checked) =>
                setBurnData((prev) => ({ ...prev, usage: checked }))
              }
              disabled={burnLoading}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor="burn-providers">Connected providers</FieldLabel>
            <Switch
              id="burn-providers"
              checked={burnData.providers}
              onCheckedChange={(checked) =>
                setBurnData((prev) => ({ ...prev, providers: checked }))
              }
              disabled={burnLoading}
            />
          </div>
          {burnError && <p className="text-sm text-[red]">{burnError}</p>}
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="secondary"
            onClick={() => handleOpenChange(false)}
            disabled={burnLoading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            loading={burnLoading}
            disabled={!hasBurnSelection || burnLoading || disabled}
            onClick={() => void handleBurn()}
          >
            Burn my data
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteWorkspaceDialog({
  open,
  onOpenChange,
  workspaceId,
  disabled,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  disabled?: boolean;
}) {
  const { getToken } = useAuth();
  const { clearWorkspaceCache } = useDashboard();
  const router = useRouter();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const handleDelete = async () => {
    if (deleteLoading) return;
    setDeleteError(null);
    setDeleteLoading(true);
    try {
      await workspaceService.remove(workspaceId);
      clearWorkspaceCache();
      await getToken({ skipCache: true });
      onOpenChange(false);
      router.push("/dashboard");
      router.refresh();
    } catch (caught) {
      setDeleteError(getErrorMessage(caught, "Failed to delete workspace"));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={!deleteLoading}>
        <DialogHeader>
          <DialogTitle>Delete workspace?</DialogTitle>
          <DialogDescription>
            This permanently deletes the workspace and all of its related data.
          </DialogDescription>
        </DialogHeader>
        {deleteError && <p className="text-sm text-[red]">{deleteError}</p>}
        <DialogFooter>
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={deleteLoading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            loading={deleteLoading}
            disabled={deleteLoading || disabled}
            onClick={() => void handleDelete()}
          >
            Delete workspace
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function WorkspaceSettingsPage() {
  const router = useRouter();
  const { getToken } = useAuth();
  const {
    activeWorkspace,
    availableWorkspaces,
    setWorkspaceData,
    user,
    membership,
    getMembersForWorkspace,
    getMembersCache,
    upsertMembers,
    isLoadingMembers,
    clearWorkspaceCache,
  } = useDashboard();

  const [initialWorkspaceDetailsState, setInitialWorkspaceDetails] = useState<Workspace | null>(activeWorkspace);
  const [currentWorkspaceDetails, setWorkspaceDetails] = useState<Workspace | null>(activeWorkspace);
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const [saveLoading, setSaveLoading] = useState(false);

  const [membersError, setMembersError] = useState<string | null>(null);
  const [membersPending, setMembersPending] = useState(false);

  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [leaveLoading, setLeaveLoading] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [burnOpen, setBurnOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);

  useEffect(() => {
    if (!activeWorkspace) return;
    void getMembersForWorkspace(activeWorkspace.workspace_id).catch((err) => {
      setMembersError(getErrorMessage(err, "Failed to load members"));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspace]);

  if (
    !activeWorkspace ||
    !user ||
    isLoadingMembers(activeWorkspace.workspace_id) ||
    getMembersCache(activeWorkspace.workspace_id) === null
  ) {
    return <WorkspaceSettingsLoading />;
  }

  const workspaceId = activeWorkspace.workspace_id;
  const membersList = getMembersCache(workspaceId) ?? [];
  const workspaceDetails = currentWorkspaceDetails ?? activeWorkspace;
  const initialWorkspaceDetails = initialWorkspaceDetailsState ?? activeWorkspace;

  const currentRole = membership.find(
    (entry) => entry.workspaceId === activeWorkspace.workspace_id,
  )?.role;
  const canManageMembers = can(currentRole, "manage-members");
  const canEditWorkspace = can(currentRole, "edit-workspace");
  const canDeleteWorkspace = can(currentRole, "delete-workspace");
  const canBurnData = can(currentRole, "burn-data");
  const deleteDisabled =
    !canDeleteWorkspace ||
    (activeWorkspace.type === "personal" && currentRole === "owner");
  const leaveDisabled =
    activeWorkspace.type === "personal" && currentRole === "owner";

  const hasChanges =
    workspaceDetails.name !== initialWorkspaceDetails.name || image !== null;

  const logoPreview = image ? URL.createObjectURL(image) : workspaceDetails.logo_url;

  const handleReset = () => {
    setWorkspaceDetails(initialWorkspaceDetails);
    setImage(null);
    setError(null);
    if (fileInput.current) {
      fileInput.current.value = "";
    }
  };

  const handleSave = async () => {
    if (saveLoading || !hasChanges || !canEditWorkspace) return;
    setError(null);
    const trimmed = workspaceDetails.name.trim();
    if (trimmed.length < WORKSPACE_NAME_MIN || trimmed.length > WORKSPACE_NAME_MAX) {
      setError(`Name must be between ${WORKSPACE_NAME_MIN} and ${WORKSPACE_NAME_MAX} characters`);
      return;
    }
    setSaveLoading(true);
    try {
      const updated = await workspaceService.update(activeWorkspace.workspace_id, {
        name: trimmed,
        image: image ?? undefined,
      });
      setWorkspaceDetails(updated);
      setInitialWorkspaceDetails(updated);
      setImage(null);
      if (fileInput.current) {
        fileInput.current.value = "";
      }
      const nextWorkspaces = availableWorkspaces.map((item) =>
        item.workspace_id === updated.workspace_id ? updated : item,
      );
      setWorkspaceData(
        activeWorkspace.workspace_id === updated.workspace_id ? updated : activeWorkspace,
        nextWorkspaces,
      );
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to update workspace"));
    } finally {
      setSaveLoading(false);
    }
  };

  const handleRoleChange = async (
    userId: string,
    role: WorkspaceMemberRole,
    source: "table" | "dialog" = "table",
  ) => {
    if (source === "table" && membersPending) return;
    if (source === "table") {
      setMembersError(null);
      setMembersPending(true);
    }
    try {
      const updated = await workspaceService.updateMemberRole(
        workspaceId,
        userId,
        role,
      );
      const current = getMembersCache(workspaceId) ?? [];
      upsertMembers(
        workspaceId,
        current.map((member) =>
          member.user_id === userId ? { ...member, ...updated } : member,
        ),
      );
    } catch (caught) {
      const message = getErrorMessage(caught, "Failed to update role");
      if (source === "table") {
        setMembersError(message);
      }
    } finally {
      if (source === "table") {
        setMembersPending(false);
      }
    }
  };

  const handleRemoveMember = async (userId: string) => {
    if (membersPending) return;
    setMembersError(null);
    setMembersPending(true);
    try {
      await workspaceService.removeMember(workspaceId, userId);
      const current = getMembersCache(workspaceId) ?? [];
      upsertMembers(
        workspaceId,
        current.filter((member) => member.user_id !== userId),
      );
    } catch (caught) {
      setMembersError(getErrorMessage(caught, "Failed to remove member"));
    } finally {
      setMembersPending(false);
    }
  };

  const handleLeave = async () => {
    if (leaveLoading) return;
    setLeaveError(null);
    setLeaveLoading(true);
    try {
      await workspaceService.leave(workspaceId);
      clearWorkspaceCache();
      await getToken({ skipCache: true });
      router.push("/dashboard");
      router.refresh();
    } catch (caught) {
      setLeaveError(getErrorMessage(caught, "Failed to leave workspace"));
    } finally {
      setLeaveLoading(false);
    }
  };

  return (
    <div className="content-max mx-auto w-full space-y-8 flex flex-col gap-2 pt-5">
      <div className="flex">
        <div className="flex-1">
          <p className="font-medium">Logo</p>
          <p className="text-muted-foreground">Looks nice on dashboard :)</p>
        </div>
        <WorkspaceLogo
          workspaceId={workspaceDetails.workspace_id}
          logoUrl={logoPreview}
          onClick={canEditWorkspace ? () => fileInput.current?.click() : undefined}
          size="lg"
          className={cn("shadow-md", canEditWorkspace && "cursor-pointer")}
        />
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="hidden"
          disabled={!canEditWorkspace}
          onChange={(event) => setImage(event.target.files?.[0] ?? null)}
        />
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Name</p>
          <p className="text-muted-foreground">Name your workspace as you can have upto 5 of them</p>
        </div>
        <Input
          className="md:w-60"
          id="workspace-name"
          placeholder="workspace name"
          value={workspaceDetails.name}
          onChange={(event) =>
            setWorkspaceDetails((prev) =>
              ({ ...(prev ?? activeWorkspace), name: event.target.value }),
            )
          }
          disabled={saveLoading || !canEditWorkspace}
        />
      </div>

      <div className="border-t w-full" />

      <div className="flex flex-col gap-4">
        <div className="flex md:flex-row flex-col gap-4">
          <div className="flex-1">
            <p className="font-medium">Members</p>
            <p className="text-muted-foreground">Manage who has access to this workspace.</p>
          </div>
          {canManageMembers && (
            <Button
              type="button"
              onClick={() => {
                setAddMemberOpen(true);
              }}
            >
              Add member
            </Button>
          )}
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-50">Member</TableHead>
              <TableHead className="w-20">Role</TableHead>
              <TableHead className="text-right">Joined</TableHead>
              {canManageMembers && <TableHead className="w-10" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {membersList.map((member) => (
              <TableRow key={member.user.user_id}>
                <TableCell>
                  <div className="flex min-w-0 items-center gap-3">
                    <UserAvatar user={member.user} />
                    <div className="min-w-0 w-40">
                      <p className="truncate text-sm">{member.user.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {member.user.email}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="capitalize">
                  <span className="rounded-xs leading-none text-xs px-2 py-1 bg-muted border">{member.role}</span>
                </TableCell>
                <TableCell className="text-muted-foreground text-right">
                  {timeAgo(member.created_at)}
                </TableCell>
                {canManageMembers && (
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        disabled={member.user.user_id == user.user_id}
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
                                  void handleRoleChange(member.user.user_id, role, "table")
                                }
                              >
                                <span className="capitalize">{role}</span>
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuSubContent>
                        </DropdownMenuSub>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => void handleRemoveMember(member.user.user_id)}
                        >
                          Remove
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {membersError && <p className="text-sm text-[red]">{membersError}</p>}
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Leave workspace</p>
          <p className="text-muted-foreground">Leave this workspace and lose access to its providers, cards, usage logs.</p>
        </div>
        <Button
          type="button"
          variant="secondary"
          disabled={leaveDisabled}
          loading={leaveLoading}
          onClick={() => void handleLeave()}
        >
          Leave workspace
        </Button>
      </div>
      {leaveError && <p className="text-sm text-[red]">{leaveError}</p>}

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Burn my data</p>
          <p className="text-muted-foreground">Wipes out your providers, cards, usage logs, members without deleting the workspace</p>
        </div>
        <Button
          type="button"
          variant="secondary"
          disabled={!canBurnData}
          onClick={() => {
            setBurnOpen(true);
          }}
        >
          Burn my data
        </Button>
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Delete workspace</p>
          <p className="text-muted-foreground">Deletes your workspace, providers, cards, usage logs, members.</p>
        </div>
        <Button
          type="button"
          variant="destructive"
          disabled={deleteDisabled}
          onClick={() => {
            setDeleteOpen(true);
          }}
        >
          Delete workspace
        </Button>
      </div>

      <SaveDetailsPopup
        visible={hasChanges}
        saveLoading={saveLoading}
        onCancel={handleReset}
        onSave={() => void handleSave()}
      />

      {error && <p className="text-sm text-[red]">{error}</p>}

      <DeleteWorkspaceDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        workspaceId={activeWorkspace.workspace_id}
        disabled={deleteDisabled}
      />

      <BurnDataDialog
        open={burnOpen}
        onOpenChange={setBurnOpen}
        workspaceId={activeWorkspace.workspace_id}
        disabled={!canBurnData}
      />

      <AddMemberDialog
        open={addMemberOpen}
        onOpenChange={setAddMemberOpen}
        workspaceId={workspaceId}
        currentUserId={user.user_id}
      />
    </div>
  );
}
