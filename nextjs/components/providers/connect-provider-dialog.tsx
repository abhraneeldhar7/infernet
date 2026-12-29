"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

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
import { ProviderLogo } from "@/components/ui/provider-logo";
import { getErrorMessage } from "@/lib/errors";
import { USER_NAME_MAX, USER_NAME_MIN } from "@/lib/limits";
import { providerCatalog, type ProviderCatalogKey } from "@/lib/providers-catalog";
import { providerService, type ProviderInfo, type UserProviderDetails } from "@/lib/services/provider";

type ConnectProviderDialogProps = {
  activeWorkspaceId: string;
  provider: ProviderInfo;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onConnected?: (provider: UserProviderDetails) => void;
  inline?: boolean;
  onClose?: () => void;
  onLoadingChange?: (loading: boolean) => void;
  mode?: "connect" | "change-key";
  providerId?: string;
};

export default function ConnectProviderDialog({
  activeWorkspaceId,
  provider,
  open,
  onOpenChange,
  onConnected,
  inline = false,
  onClose,
  onLoadingChange,
  mode = "connect",
  providerId,
}: ConnectProviderDialogProps) {
  const router = useRouter();
  const [name, setName] = useState(provider.provider_data.label ?? "");
  const [apiKey, setApiKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);

  useEffect(() => {
    setName(provider.provider_data.label ?? "");
    setApiKey("");
    setError(null);
  }, [provider.provider_data.key, provider.provider_data.label]);

  const { provider_data } = provider;
  const link = providerCatalog[provider_data.key as ProviderCatalogKey];
  const canSubmit =
    (mode === "change-key" || name.trim().length >= USER_NAME_MIN) &&
    (mode === "change-key" || name.trim().length <= USER_NAME_MAX) &&
    apiKey.length > 0 &&
    !saveLoading;

  const handleConnect = async () => {
    if (!canSubmit) return;
    if (mode === "change-key" && !providerId) return;
    setError(null);
    setSaveLoading(true);
    onLoadingChange?.(true);
    try {
      const updated =
        mode === "change-key" && providerId
          ? await providerService.changeApiKey(providerId, apiKey)
          : await providerService.connect(activeWorkspaceId, {
              provider_key: provider_data.key,
              api_key: apiKey,
              name: name.trim(),
            });
      setApiKey("");
      onConnected?.(updated);
      router.refresh();
      if (inline) {
        onClose?.();
      } else {
        onOpenChange?.(false);
      }
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to connect provider"));
    } finally {
      setSaveLoading(false);
      onLoadingChange?.(false);
    }
  };

  const header = (
    <>
      <DialogTitle className="flex items-center gap-2">
        <ProviderLogo providerKey={provider_data.key} size="sm" />
        {mode === "change-key" ? `Change ${provider_data.label} API key` : provider_data.label}
      </DialogTitle>
      <DialogDescription>
        Go to{" "}
        <Link
          href={link.consoleUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-muted-foreground mx-0.5"
        >
          {link.label}
        </Link>{" "}
        for your key
      </DialogDescription>
    </>
  );

  const form = (
    <form
      className="w-full"
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void handleConnect();
      }}
    >
      <FieldGroup>
        {mode === "connect" && (
          <Field>
            <FieldLabel htmlFor="provider-alias">Alias (Multiple {provider_data.label} accounts possible)</FieldLabel>
            <Input
              id="provider-alias"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={saveLoading}
              minLength={USER_NAME_MIN}
              maxLength={USER_NAME_MAX}
              required
            />
          </Field>
        )}
        <Field>
          <FieldLabel htmlFor="provider-api-key">API key</FieldLabel>
          <Input
            id="provider-api-key"
            autoFocus
            type="password"
            placeholder="Paste in your api key here..."
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            disabled={saveLoading}
            required
          />
        </Field>
        {error && <p className="text-sm text-destructive break-all">{error}</p>}
      </FieldGroup>
      <button type="submit" className="hidden" />
    </form>
  );

  const cancelButton = (
    <Button
      type="button"
      variant="secondary"
      className="w-full"
      disabled={saveLoading}
      onClick={() => {
        if (inline) {
          onClose?.();
        } else {
          onOpenChange?.(false);
        }
      }}
    >
      Cancel
    </Button>
  );

  const submitButton = (
    <Button
      type="button"
      className="w-full"
      loading={saveLoading}
      disabled={!canSubmit}
      onClick={() => void handleConnect()}
    >
      {mode === "change-key" ? "Change API key" : "Connect"}
    </Button>
  );

  if (inline) {
    return (
      <>
        <div className="flex w-full flex-col gap-4">
          <DialogHeader>{header}</DialogHeader>
          {form}
        </div>
        <div className="mt-2 flex w-full gap-2 border-t bg-muted/40 p-2 dark:bg-muted">
          {cancelButton}
          {submitButton}
        </div>
      </>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange?.(next);
      }}
    >
      <DialogContent showCloseButton={!saveLoading}>
        <DialogHeader>{header}</DialogHeader>
        {form}
        <DialogFooter>
          {cancelButton}
          {submitButton}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
