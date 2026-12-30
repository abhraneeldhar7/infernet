"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import { SaveCardKeyFields, SaveCardKeyHeader } from "@/components/cards/create-card-form";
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
import { getErrorMessage } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { cardService, type CardDetails } from "@/lib/services/card";
import ScrollToTop from "@/components/shared/scrollToTop";
import CardSettingsLoading from "./loading";

export default function CardSettingsPage() {
  const params = useParams();
  const cardId = typeof params.cardId === "string" ? params.cardId : "";
  const router = useRouter();
  const {
    activeWorkspace,
    currentUser,
    cards,
    members,
    cardsLoading,
    getCardById,
    getMembers,
    upsertCard,
    removeCard,
  } = useDashboard();
  const card = cards.items.find((item) => item.card_id === cardId) ?? null;
  const initialCardDetails = card ? (card as CardDetails) : null;

  const [cardDetails, setCardDetails] = useState<CardDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState<string | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    if (!cardId || !activeWorkspace) return;
    let active = true;
    const load = async () => {
      const [cardData] = await Promise.all([
        getCardById(cardId),
        getMembers(activeWorkspace.workspace_id),
      ]);
      if (!active) return;
      setCardDetails(cardData);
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
    cardsLoading ||
    members.lastFetched === null ||
    !cardDetails ||
    !initialCardDetails
  ) {
    return (
      <>
        <ScrollToTop />
        <CardSettingsLoading />
      </>
    );
  }

  const role =
    members.items.find((member) => member.user.user_id === currentUser?.user.user_id)
      ?.role ?? null;
  const canEditCard = can(role, "edit-card");
  const canDeleteCard = can(role, "delete-card");
  const hasChanges = cardDetails.name !== initialCardDetails.name;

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

  const closeResetDialog = () => {
    setResetOpen(false);
    setResetKey(null);
    setResetError(null);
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
      <SettingRow
        title="Card name"
        description="Display name for this card."
      >
        <Input
          className="md:w-60"
          id="card-name"
          placeholder="card name"
          value={cardDetails.name}
          onChange={(event) => updateCardDetails({ name: event.target.value })}
          disabled={saveLoading || !canEditCard}
        />
      </SettingRow>

      <div className="border-t w-full" />

      <SettingRow
        title="Reset key"
        description="Generate a new key. Your current key will stop working."
      >
        <Button
          type="button"
          variant="secondary"
          disabled={!canEditCard}
          onClick={() => {
            setResetError(null);
            setResetKey(null);
            setResetOpen(true);
          }}
        >
          Reset key
        </Button>
      </SettingRow>

      <div className="border-t w-full" />

      <SettingRow
        title="Delete card"
        description="Deletes your card and revokes its access key."
      >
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
      </SettingRow>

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
          if (resetLoading || resetKey) return;
          if (!next) {
            closeResetDialog();
          }
        }}
      >
        <DialogContent showCloseButton={!resetLoading && !resetKey}>
          {resetKey ? (
            <>
              <DialogHeader>
                <SaveCardKeyHeader />
              </DialogHeader>
              <SaveCardKeyFields apiKey={resetKey} />
              <DialogFooter grid={false}>
                <Button
                  type="button"
                  className="w-full bg-background"
                  variant="secondary"
                  onClick={closeResetDialog}
                >
                  I have copied the key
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
