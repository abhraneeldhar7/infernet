"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Ellipsis } from "lucide-react";

import { useUserProvider } from "@/components/providers/user-provider";
import { useWorkspaceProvider } from "@/components/providers/workspace-provider";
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
import type { WorkspaceMemberDetails } from "@/lib/services/workspace";
import { workspaceService } from "@/lib/services/workspace";
import { cn, timeAgo } from "@/lib/utils";

const ROLES: WorkspaceMemberRole[] = ["owner", "admin", "member"];

export default function WorkspaceSettingsView({
  members,
}: {
  members: WorkspaceMemberDetails[];
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const { activeWorkspace, availableWorkspaces, setWorkspaceData } =
    useWorkspaceProvider();
  const { user, membership } = useUserProvider();

  const [initialWorkspaceDetailsState, setInitialWorkspaceDetails] = useState<Workspace | null>(activeWorkspace);
  const [currentWorkspaceDetails, setWorkspaceDetails] = useState<Workspace | null>(activeWorkspace);
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [burnOpen, setBurnOpen] = useState(false);
  const [burnError, setBurnError] = useState<string | null>(null);
  const [burnData, setBurnData] = useState({
    cards: false,
    usage: false,
    providers: false,
  });

  const [loading, setLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [burnLoading, setBurnLoading] = useState(false);

  const [membersList, setMembersList] = useState<WorkspaceMemberDetails[]>(members);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [membersPending, setMembersPending] = useState(false);

  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [searching, setSearching] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<User | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removePending, setRemovePending] = useState(false);

  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [leaveLoading, setLeaveLoading] = useState(false);

  useEffect(() => {
    if (!addMemberOpen) return;
    const query = searchQuery.trim();
    if (query.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!activeWorkspace) return;
      void workspaceService
        .searchUsers(activeWorkspace.workspace_id, query)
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
  }, [addMemberOpen, searchQuery, activeWorkspace]);

  if (!activeWorkspace || !user) {
    return null;
  }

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
  const hasBurnSelection = burnData.cards || burnData.usage || burnData.providers;
  const visibleResults = searchResults.filter(
    (result) => result.user_id !== user.user_id,
  );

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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading || !hasChanges) return;
    setError(null);
    const trimmed = workspaceDetails.name.trim();
    if (trimmed.length < WORKSPACE_NAME_MIN || trimmed.length > WORKSPACE_NAME_MAX) {
      setError(`Name must be between ${WORKSPACE_NAME_MIN} and ${WORKSPACE_NAME_MAX} characters`);
      return;
    }
    setLoading(true);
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
      router.refresh();
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to update workspace"));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (deleteLoading) return;
    setDeleteError(null);
    setDeleteLoading(true);
    try {
      await workspaceService.remove(activeWorkspace.workspace_id);
      await getToken({ skipCache: true });
      setDeleteOpen(false);
      router.push("/dashboard");
      router.refresh();
    } catch (caught) {
      setDeleteError(getErrorMessage(caught, "Failed to delete workspace"));
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleBurn = async () => {
    if (burnLoading || !hasBurnSelection || !canBurnData) return;
    setBurnError(null);
    setBurnLoading(true);
    try {
      await workspaceService.purge(activeWorkspace.workspace_id, burnData);
      setBurnOpen(false);
      setBurnData({ cards: false, usage: false, providers: false });
      router.refresh();
    } catch (caught) {
      setBurnError(getErrorMessage(caught, "Failed to burn data"));
    } finally {
      setBurnLoading(false);
    }
  };

  const closeAddMemberDialog = () => {
    setAddMemberOpen(false);
    setSearchQuery("");
    setSearchResults([]);
    setSearching(false);
    setDialogError(null);
    setPendingUserId(null);
    setRemoveTarget(null);
    setRemoveError(null);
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
        activeWorkspace.workspace_id,
        target.user_id,
        role,
      );
      setMembersList((prev) => {
        if (prev.some((member) => member.user_id === added.user_id)) {
          return prev.map((member) =>
            member.user_id === added.user_id ? added : member,
          );
        }
        return [...prev, added];
      });
    } catch (caught) {
      setDialogError(getErrorMessage(caught, "Failed to add member"));
    } finally {
      setPendingUserId(null);
    }
  };

  const handleRoleChange = async (
    userId: string,
    role: WorkspaceMemberRole,
    source: "table" | "dialog" = "table",
  ) => {
    if (source === "dialog" ? pendingUserId !== null : membersPending) return;
    if (source === "dialog") {
      setDialogError(null);
      setPendingUserId(userId);
    } else {
      setMembersError(null);
      setMembersPending(true);
    }
    try {
      const updated = await workspaceService.updateMemberRole(
        activeWorkspace.workspace_id,
        userId,
        role,
      );
      setMembersList((prev) =>
        prev.map((member) =>
          member.user_id === userId ? { ...member, ...updated } : member,
        ),
      );
    } catch (caught) {
      const message = getErrorMessage(caught, "Failed to update role");
      if (source === "dialog") {
        setDialogError(message);
      } else {
        setMembersError(message);
      }
    } finally {
      if (source === "dialog") {
        setPendingUserId(null);
      } else {
        setMembersPending(false);
      }
    }
  };

  const handleRemoveMember = async (userId: string) => {
    if (membersPending) return;
    setMembersError(null);
    setMembersPending(true);
    try {
      await workspaceService.removeMember(activeWorkspace.workspace_id, userId);
      setMembersList((prev) =>
        prev.filter((member) => member.user_id !== userId),
      );
    } catch (caught) {
      setMembersError(getErrorMessage(caught, "Failed to remove member"));
    } finally {
      setMembersPending(false);
    }
  };

  const handleConfirmRemove = async () => {
    if (!removeTarget || removePending) return;
    const userId = removeTarget.user_id;
    setRemoveError(null);
    setRemovePending(true);
    try {
      await workspaceService.removeMember(activeWorkspace.workspace_id, userId);
      setMembersList((prev) =>
        prev.filter((member) => member.user_id !== userId),
      );
      setRemoveTarget(null);
    } catch (caught) {
      setRemoveError(getErrorMessage(caught, "Failed to remove member"));
    } finally {
      setRemovePending(false);
    }
  };

  const handleLeave = async () => {
    if (leaveLoading) return;
    setLeaveError(null);
    setLeaveLoading(true);
    try {
      await workspaceService.leave(activeWorkspace.workspace_id);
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
          disabled={loading || !canEditWorkspace}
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
                setDialogError(null);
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
            setBurnError(null);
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
            setDeleteError(null);
            setDeleteOpen(true);
          }}
        >
          Delete workspace
        </Button>
      </div>

      <div className={cn("border shadow-sm bg-muted/20 backdrop-blur-[10px] p-2 pl-4 rounded-md fixed left-[50%] translate-x-[-50%] max-w-[500px] w-full transition-all", hasChanges ? "bottom-5" : "-bottom-30")}>
        <div className="flex gap-2 items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">Save your made changes</p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={handleReset}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" loading={loading}>
              Save
            </Button>
          </div>
        </div>
      </div>

      {error && <p className="text-sm text-[red]">{error}</p>}

      <Dialog
        open={deleteOpen}
        onOpenChange={(next) => {
          if (deleteLoading) return;
          setDeleteError(null);
          setDeleteOpen(next);
        }}
      >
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
              onClick={() => setDeleteOpen(false)}
              disabled={deleteLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={deleteLoading}
              disabled={deleteLoading}
              onClick={() => void handleDelete()}
            >
              Delete workspace
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={burnOpen}
        onOpenChange={(next) => {
          if (burnLoading) return;
          setBurnError(null);
          setBurnOpen(next);
          if (!next) {
            setBurnData({ cards: false, usage: false, providers: false });
          }
        }}
      >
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
              onClick={() => setBurnOpen(false)}
              disabled={burnLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={burnLoading}
              disabled={!hasBurnSelection || burnLoading}
              onClick={() => void handleBurn()}
            >
              Burn my data
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={addMemberOpen}
        onOpenChange={(next) => {
          if (next) {
            setDialogError(null);
            setAddMemberOpen(true);
          } else {
            closeAddMemberDialog();
          }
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
                                    void handleRoleChange(result.user_id, role, "dialog")
                                  }
                                >
                                  <span className="capitalize">{role}</span>
                                </DropdownMenuItem>
                              ),
                            )}
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => {
                                setRemoveError(null);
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

      <Dialog
        open={removeTarget !== null}
        onOpenChange={(next) => {
          if (removePending) return;
          if (!next) {
            setRemoveError(null);
            setRemoveTarget(null);
          }
        }}
      >
        <DialogContent showCloseButton={!removePending}>
          <DialogHeader>
            <DialogTitle>Remove member?</DialogTitle>
            <DialogDescription>
              This removes them from the workspace and revokes their access.
            </DialogDescription>
          </DialogHeader>
          {removeTarget && (
            <div className="flex min-w-0 items-center gap-3">
              <UserAvatar user={removeTarget} />
              <div className="min-w-0 w-40">
                <p className="truncate text-sm">{removeTarget.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {removeTarget.email}
                </p>
              </div>
            </div>
          )}
          {removeError && <p className="text-sm text-[red]">{removeError}</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setRemoveTarget(null)}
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
    </div>
  );
}
