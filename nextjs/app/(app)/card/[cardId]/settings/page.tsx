"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { CheckIcon, CopyIcon, KeySquareIcon } from "lucide-react";

import {
  CardAllowedProviders,
  CardModeSelector,
  CardTokenLimit,
} from "@/components/cards/card-options";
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
import type { Model } from "@/lib/entity";
import { getErrorMessage } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { cardService, type CardDetails } from "@/lib/services/card";
import { providerService } from "@/lib/services/provider";
import { copyToClipboard } from "@/lib/utils";
import CardSettingsLoading from "./loading";

export default function CardSettingsPage() {
  const params = useParams();
  const cardId = typeof params.cardId === "string" ? params.cardId : "";
  const router = useRouter();
  const {
    activeWorkspace,
    membership,
    getCard,
    getConnectedProviders,
    getAvailableProviders,
    getMembersForWorkspace,
    getCardCache,
    getConnectedProvidersCache,
    getAvailableProvidersCache,
    upsertCard,
    removeCard,
    isLoadingCard,
    isLoadingConnectedProviders,
    isLoadingAvailableProviders,
  } = useDashboard();
  const card = getCardCache(cardId);
  const initialCardDetails = card ? (card as CardDetails) : null;
  const connectedUserProviders = getConnectedProvidersCache() ?? [];
  const catalogue = getAvailableProvidersCache() ?? [];

  const [modelsByProvider, setModelsByProvider] = useState<Record<string, Model[]>>({});
  const [cardDetails, setCardDetails] = useState<CardDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    if (!cardId || !activeWorkspace) return;
    let active = true;
    const load = async () => {
      const [cardData] = await Promise.all([
        getCard(cardId),
        getConnectedProviders(),
        getAvailableProviders(),
        getMembersForWorkspace(activeWorkspace.workspace_id),
      ]);
      if (!active) return;
      setCardDetails(cardData);

      const modelEntries = await Promise.all(
        (getConnectedProvidersCache() ?? []).map(async (provider) => [
          provider.provider_id,
          await providerService.models(provider.provider_id).catch(() => []),
        ] as const),
      );
      if (!active) return;
      setModelsByProvider(Object.fromEntries(modelEntries));
    };
    load();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardId, activeWorkspace]);

  if (
    !cardId ||
    !activeWorkspace ||
    isLoadingCard(cardId) ||
    isLoadingConnectedProviders ||
    isLoadingAvailableProviders ||
    !cardDetails ||
    !initialCardDetails
  ) {
    return <CardSettingsLoading />;
  }

  const role = membership.find(
    (entry) => entry.workspaceId === cardDetails.workspace_id,
  )?.role;
  const canEditCard = can(role, "edit-card");
  const canDeleteCard = can(role, "delete-card");
  const hasChanges =
    cardDetails.name !== initialCardDetails.name ||
    cardDetails.status !== initialCardDetails.status ||
    cardDetails.mode !== initialCardDetails.mode ||
    cardDetails.fixed_model_id !== initialCardDetails.fixed_model_id ||
    cardDetails.token_limit !== initialCardDetails.token_limit ||
    cardDetails.token_limit_window !== initialCardDetails.token_limit_window ||
    cardDetails.allowed_provider_ids.length !==
      initialCardDetails.allowed_provider_ids.length ||
    cardDetails.allowed_provider_ids.some(
      (id, index) => id !== initialCardDetails.allowed_provider_ids[index],
    );

  const updateCardDetails = (changes: Partial<CardDetails>) => {
    setCardDetails((previous) => (previous ? { ...previous, ...changes } : previous));
  };

  const handleReset = () => {
    setCardDetails(initialCardDetails);
    setError(null);
  };

  const handleSave = async () => {
    if (saveLoading || !hasChanges || !canEditCard) return;
    setError(null);
    const trimmedName = cardDetails.name.trim();
    if (!trimmedName) {
      setError("Card name is required");
      return;
    }
    setSaveLoading(true);
    try {
      const updated = await cardService.update(cardDetails.card_id, {
        ...cardDetails,
        name: trimmedName,
        key_hash: cardDetails.key_hash ?? "",
      });
      setCardDetails(updated);
      upsertCard(updated);
      router.refresh();
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to update card"));
    } finally {
      setSaveLoading(false);
    }
  };

  const handleResetKey = async () => {
    if (resetLoading) return;
    setResetError(null);
    setResetLoading(true);
    try {
      const result = await cardService.resetKey(cardDetails.card_id);
      upsertCard(result.card);
      setResetKey(result.api_key);
    } catch (caught) {
      setResetError(getErrorMessage(caught, "Failed to reset card key"));
    } finally {
      setResetLoading(false);
    }
  };

  const handleCopyKey = async () => {
    if (!resetKey) return;
    setCopied(await copyToClipboard(resetKey));
  };

  const closeResetDialog = () => {
    setResetOpen(false);
    setResetKey(null);
    setResetError(null);
    setCopied(false);
  };

  const handleDelete = async () => {
    if (deleteLoading) return;
    setDeleteError(null);
    setDeleteLoading(true);
    try {
      await cardService.delete(cardDetails.card_id);
      removeCard(cardDetails.card_id);
      setDeleteOpen(false);
      router.push("/dashboard");
      router.refresh();
    } catch (caught) {
      setDeleteError(getErrorMessage(caught, "Failed to delete card"));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="content-max mx-auto w-full space-y-8 flex flex-col gap-2 pt-5">
      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Card name</p>
          <p className="text-muted-foreground">Display name for this card.</p>
        </div>
        <Input
          className="md:w-60"
          id="card-name"
          placeholder="card name"
          value={cardDetails.name}
          onChange={(event) => updateCardDetails({ name: event.target.value })}
          disabled={saveLoading || !canEditCard}
        />
      </div>

      <div className="border-t w-full" />

      <CardModeSelector
        card={cardDetails}
        onChange={updateCardDetails}
        disabled={!canEditCard}
        connectedUserProviders={connectedUserProviders}
        modelsByProvider={modelsByProvider}
      />

      <div className="border-t w-full" />

      <CardTokenLimit
        card={cardDetails}
        initialCard={initialCardDetails}
        onChange={updateCardDetails}
        disabled={!canEditCard}
      />

      <div className="border-t w-full" />

      <CardAllowedProviders
        card={cardDetails}
        onChange={updateCardDetails}
        disabled={!canEditCard}
        connectedUserProviders={connectedUserProviders}
        catalogue={catalogue}
      />

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Reset key</p>
          <p className="text-muted-foreground">Generate a new key. Your current key will stop working.</p>
        </div>
        <Button
          type="button"
          variant="secondary"
          disabled={!canEditCard}
          onClick={() => {
            setResetError(null);
            setResetKey(null);
            setCopied(false);
            setResetOpen(true);
          }}
        >
          Reset key
        </Button>
      </div>

      <div className="border-t w-full" />

      <div className="flex md:flex-row flex-col">
        <div className="flex-1">
          <p className="font-medium">Delete card</p>
          <p className="text-muted-foreground">Deletes your card and revokes its access key.</p>
        </div>
        <Button
          type="button"
          variant="destructive"
          disabled={!canDeleteCard}
          onClick={() => {
            setDeleteError(null);
            setDeleteOpen(true);
          }}
        >
          Delete card
        </Button>
      </div>

      <SaveDetailsPopup
        visible={hasChanges}
        saveLoading={saveLoading}
        onCancel={handleReset}
        onSave={() => void handleSave()}
      />

      {error && <p className="text-sm text-[red]">{error}</p>}

      <Dialog
        open={resetOpen}
        onOpenChange={(next) => {
          if (resetLoading) return;
          if (!next) {
            closeResetDialog();
          }
        }}
      >
        <DialogContent showCloseButton={!resetLoading}>
          {resetKey ? (
            <>
              <DialogHeader>
                <DialogTitle>Save your key</DialogTitle>
                <DialogDescription>This key will power any app that supports infernet.</DialogDescription>
              </DialogHeader>
              <div className="mt-3 flex gap-2">
                <div className="relative flex-1">
                  <Input
                    type="password"
                    value={resetKey}
                    readOnly
                    className="w-full bg-background pl-9"
                  />
                  <div className="absolute top-0 left-0 h-full z-2 p-2.5 flex items-center justify-center text-muted-foreground">
                    <KeySquareIcon size={18} />
                  </div>
                </div>
                <Button className="w-25" type="button" onClick={() => void handleCopyKey()}>
                  {copied ? (
                    <>Copied <CheckIcon /></>
                  ) : (
                    <>Copy <CopyIcon /></>
                  )}
                </Button>
              </div>
              <DialogFooter>
                <Button type="button" className="w-full" variant="secondary" onClick={closeResetDialog}>
                  Done
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Reset card key?</DialogTitle>
                <DialogDescription>
                  This permanently invalidates the current key. You will see the new key once.
                </DialogDescription>
              </DialogHeader>
              {resetError && <p className="text-sm text-[red]">{resetError}</p>}
              <DialogFooter>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={closeResetDialog}
                  disabled={resetLoading}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  loading={resetLoading}
                  disabled={resetLoading}
                  onClick={() => void handleResetKey()}
                >
                  Reset key
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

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
            <DialogTitle>Delete card?</DialogTitle>
            <DialogDescription>
              This permanently deletes the card and revokes its access key.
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
              Delete card
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
