"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

import ConnectProviderDialog from "@/components/providers/connect-provider-dialog";
import { useDashboard } from "@/components/context/dashboard-provider";
import SaveDetailsPopup from "@/components/shared/save-details-popup";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ProviderLogo } from "@/components/ui/provider-logo";
import { getErrorMessage } from "@/lib/errors";
import { USER_NAME_MAX, USER_NAME_MIN } from "@/lib/limits";
import { can } from "@/lib/permissions";
import { providerService } from "@/lib/services/provider";
import ProviderSettingsLoading from "./loading";

export default function ProviderSettingsPage() {
  const params = useParams();
  const providerId = typeof params.providerId === "string" ? params.providerId : "";
  const {
    getProvider,
    getProviderCache,
    getAvailableProviders,
    getAvailableProvidersCache,
    isLoadingProvider,
    isLoadingAvailableProviders,
    upsertProvider,
    removeProvider,
    membership,
  } = useDashboard();
  const router = useRouter();

  const provider = getProviderCache(providerId);
  const [name, setName] = useState(provider?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);

  const [keyOpen, setKeyOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    if (!providerId) return;
    let active = true;
    void Promise.all([getProvider(providerId), getAvailableProviders()])
      .then(([providerData]) => {
        if (!active) return;
        setName(providerData.name);
      })
      .catch(() => { });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [providerId]);

  if (
    !providerId ||
    isLoadingProvider(providerId) ||
    isLoadingAvailableProviders ||
    !provider
  ) {
    return <ProviderSettingsLoading />;
  }

  const catalogue = getAvailableProvidersCache() ?? [];
  const role = membership.find(
    (entry) => entry.workspaceId === provider.workspace_id,
  )?.role;
  const canEditProvider = can(role, "edit-provider");
  const canDeleteProvider = can(role, "delete-provider");
  const providerInfo =
    catalogue.find((item) => item.provider_data.key === provider.provider_key) ?? null;
  const hasChanges = name !== provider.name;

  const handleReset = () => {
    setName(provider.name);
    setError(null);
  };

  const handleSave = async () => {
    if (saveLoading || !hasChanges || !canEditProvider) return;
    setError(null);
    const trimmed = name.trim();
    if (trimmed.length < USER_NAME_MIN || trimmed.length > USER_NAME_MAX) {
      setError(`Name must be between ${USER_NAME_MIN} and ${USER_NAME_MAX} characters`);
      return;
    }
    setSaveLoading(true);
    try {
      const updated = await providerService.update(provider.provider_id, {
        name: trimmed,
      });
      setName(updated.name);
      upsertProvider(updated);
      router.refresh();
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to update provider"));
    } finally {
      setSaveLoading(false);
    }
  };

  const handleDelete = async () => {
    if (deleteLoading) return;
    setDeleteError(null);
    setDeleteLoading(true);
    try {
      await providerService.delete(provider.provider_id);
      removeProvider(provider.provider_id);
      setDeleteOpen(false);
      router.push("/dashboard/providers");
      router.refresh();
    } catch (caught) {
      setDeleteError(getErrorMessage(caught, "Failed to delete provider"));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="content-max mx-auto w-full space-y-8 flex flex-col gap-2 pt-5">
      <div className="flex">
        <div className="flex-1">
          <p className="font-medium">Logo</p>
          <p className="text-muted-foreground">Provider logo for this account ({provider.provider_key}).</p>
        </div>
        <ProviderLogo providerKey={provider.provider_key} size="lg" />
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Name</p>
          <p className="text-muted-foreground">Display name for this provider account.</p>
        </div>
        <Input
          className="md:w-60"
          id="provider-name"
          placeholder="provider name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          disabled={saveLoading || !canEditProvider}
        />
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">API key</p>
          <p className="text-muted-foreground">Replace the api key used for this provider account.</p>
        </div>
        <Button
          type="button"
          variant="secondary"
          disabled={!canEditProvider || !providerInfo}
          onClick={() => setKeyOpen(true)}
        >
          Change API key
        </Button>
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Delete provider</p>
          <p className="text-muted-foreground">Deletes your provider account and disconnects its api key.</p>
        </div>
        <Button
          type="button"
          variant="destructive"
          disabled={!canDeleteProvider}
          onClick={() => {
            setDeleteError(null);
            setDeleteOpen(true);
          }}
        >
          Delete provider
        </Button>
      </div>

      <SaveDetailsPopup
        visible={hasChanges}
        saveLoading={saveLoading}
        onCancel={handleReset}
        onSave={() => void handleSave()}
      />

      {error && <p className="text-sm text-[red]">{error}</p>}

      {providerInfo && (
        <ConnectProviderDialog
          activeWorkspaceId={provider.workspace_id}
          provider={providerInfo}
          open={keyOpen}
          onOpenChange={setKeyOpen}
          mode="change-key"
          providerId={provider.provider_id}
          onConnected={upsertProvider}
        />
      )}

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
            <DialogTitle>Delete provider?</DialogTitle>
            <DialogDescription>
              This permanently deletes the provider account and disconnects its api key.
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
              Delete provider
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
