"use client";

import { useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { getErrorMessage } from "@/lib/errors";
import { WORKSPACE_NAME_MAX, WORKSPACE_NAME_MIN } from "@/lib/limits";
import type { Workspace, WorkspaceMemberRole } from "@/lib/schema";
import { workspaceService } from "@/lib/services/workspace";

type WorkspaceInfoScreenProps = {
  workspace: Workspace;
  currentRole: WorkspaceMemberRole | undefined;
};

export default function WorkspaceInfoScreen({
  workspace,
  currentRole,
}: WorkspaceInfoScreenProps) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [initialWorkspaceDetails, setInitialWorkspaceDetails] = useState(workspace);
  const [workspaceDetails, setWorkspaceDetails] = useState(workspace);
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [burnOpen, setBurnOpen] = useState(false);
  const [burnLoading, setBurnLoading] = useState(false);
  const [burnError, setBurnError] = useState<string | null>(null);
  const [burnData, setBurnData] = useState({
    cards: false,
    usage: false,
    providers: false,
  });

  const deleteDisabled =
    workspace.type === "personal" && currentRole === "owner";
  const hasBurnSelection = burnData.cards || burnData.usage || burnData.providers;

  const hasChanges =
    workspaceDetails.name !== initialWorkspaceDetails.name || image !== null;

  const logoPreview = image
    ? URL.createObjectURL(image)
    : workspaceDetails.logo_url ?? `/api/workspace-logo/${workspaceDetails.workspace_id}`;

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
      const updated = await workspaceService.update(workspaceDetails.workspace_id, {
        name: trimmed,
        image: image ?? undefined,
      });
      setWorkspaceDetails(updated);
      setInitialWorkspaceDetails(updated);
      setImage(null);
      if (fileInput.current) {
        fileInput.current.value = "";
      }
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
      await workspaceService.remove(workspaceDetails.workspace_id);
      await getToken({ skipCache: true });
      setDeleteOpen(false);
      router.push("/dashboard");
      router.refresh();
    } catch (caught) {
      setDeleteError(getErrorMessage(caught, "Failed to delete workspace"));
      setDeleteLoading(false);
    }
  };

  const handleBurn = async () => {
    if (burnLoading || !hasBurnSelection) return;
    setBurnError(null);
    setBurnLoading(true);
    try {
      await workspaceService.purge(workspaceDetails.workspace_id, burnData);
      setBurnOpen(false);
      setBurnData({ cards: false, usage: false, providers: false });
      router.refresh();
    } catch (caught) {
      setBurnError(getErrorMessage(caught, "Failed to burn data"));
    } finally {
      setBurnLoading(false);
    }
  };

  return (
    <div className="w-full space-y-8">
      <form onSubmit={handleSubmit} className="w-full space-y-5">
        <div>
          <Image
            src={logoPreview}
            alt="Workspace logo"
            width={500}
            height={500}
            unoptimized
            onClick={() => fileInput.current?.click()}
            className="w-25 h-25 cursor-pointer rounded-md object-cover shadow-md"
          />
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => setImage(event.target.files?.[0] ?? null)}
          />
        </div>

        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="workspace-name">Workspace Name</FieldLabel>
            <Input
              id="workspace-name"
              placeholder="workspace name"
              value={workspaceDetails.name}
              onChange={(event) =>
                setWorkspaceDetails((prev) => ({ ...prev, name: event.target.value }))
              }
              disabled={loading}
            />
          </Field>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
              disabled={!hasChanges || loading}
            >
              Reset
            </Button>
            <Button type="submit" loading={loading} disabled={!hasChanges}>
              Save
            </Button>
          </div>
          {error && <p className="text-sm text-[red]">{error}</p>}
        </FieldGroup>
      </form>

      <div className="flex gap-2">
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
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setBurnError(null);
            setBurnOpen(true);
          }}
        >
          Burn my data
        </Button>
      </div>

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
            <DialogTitle>Burn my data</DialogTitle>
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
    </div>
  );
}
