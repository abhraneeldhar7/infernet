"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

import ConnectProviderDialog from "@/components/providers/connect-provider-dialog";
import { useDashboard } from "@/components/context/dashboard-provider";
import SaveDetailsPopup from "@/components/shared/save-details-popup";
import SettingRow from "@/components/shared/setting-row";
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
import { providerService, type ProviderInfo } from "@/lib/services/provider";
import ScrollToTop from "@/components/shared/scrollToTop";
import ProviderSettingsLoading from "./loading";

export default function ProviderSettingsPage() {
  const params = useParams();
  const providerId = typeof params.providerId === "string" ? params.providerId : "";
  const {
    currentUser,
    connectedProviders,
    members,
    connectedProvidersLoading,
    getProviderById,
    getMembers,
    upsertProvider,
    removeProvider,
  } = useDashboard();
  const router = useRouter();

  const provider =
    connectedProviders.items.find((item) => item.provider_id === providerId) ?? null;
  const [catalogue, setCatalogue] = useState<ProviderInfo[] | null>(null);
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
    const load = async () => {
      const [providerData, catalogueData] = await Promise.all([
        getProviderById(providerId),
        providerService.catalogue(),
      ]);
      if (!active) return;
      setCatalogue(catalogueData);
      await getMembers(providerData.workspace_id);
      if (!active) return;
      setName(providerData.name);
    };
    void load().catch(() => { });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [providerId]);

  if (
    !providerId ||
    connectedProvidersLoading ||
    catalogue === null ||
    !provider ||
    members.lastFetched === null
  ) {
    return (
      <>
        <ScrollToTop />
        <ProviderSettingsLoading />
      </>
    );
  }

  const role =
    members.items.find((member) => member.user.user_id === currentUser?.user.user_id)
      ?.role ?? null;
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
        ...provider,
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
      <SettingRow
        title="Logo"
        description={`Provider logo for this account (${provider.provider_key}).`}
      >
        <ProviderLogo providerKey={provider.provider_key} size="lg" />
      </SettingRow>

      <div className="border-t w-full" />

      <SettingRow
        title="Name"
        description="Display name for this provider account."
      >
        <Input
          className="md:w-60"
          id="provider-name"
          placeholder="provider name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          disabled={saveLoading || !canEditProvider}
        />
      </SettingRow>

      <div className="border-t w-full" />

      <SettingRow
        title="API key"
        description="Replace the api key used for this provider account."
      >
        <Button
          type="button"
          variant="secondary"
          disabled={!canEditProvider || !providerInfo}
          onClick={() => setKeyOpen(true)}
        >
          Change API key
        </Button>
      </SettingRow>

      <div className="border-t w-full" />

      <SettingRow
        title="Delete provider"
        description="Deletes your provider account and disconnects its api key."
      >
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
      </SettingRow>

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
