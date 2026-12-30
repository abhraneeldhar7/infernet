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
  mode?: "connect" | "change-key";
  providerId?: string;
};

type UseConnectProviderFormOptions = {
  activeWorkspaceId: string;
  provider: ProviderInfo | null;
  mode?: "connect" | "change-key";
  providerId?: string;
  onConnected?: (provider: UserProviderDetails) => void;
  onDone?: () => void;
  onLoadingChange?: (loading: boolean) => void;
};

export function useConnectProviderForm({
  activeWorkspaceId,
  provider,
  mode = "connect",
  providerId,
  onConnected,
  onDone,
  onLoadingChange,
}: UseConnectProviderFormOptions) {
  const router = useRouter();
  const [name, setName] = useState(provider?.provider_data.label ?? "");
  const [apiKey, setApiKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);

  useEffect(() => {
    setName(provider?.provider_data.label ?? "");
    setApiKey("");
    setError(null);
  }, [provider?.provider_data.key, provider?.provider_data.label]);

  const providerData = provider?.provider_data ?? null;
  const link = providerData
    ? providerCatalog[providerData.key as ProviderCatalogKey]
    : null;
  const canSubmit =
    provider !== null &&
    (mode === "change-key" || name.trim().length >= USER_NAME_MIN) &&
    (mode === "change-key" || name.trim().length <= USER_NAME_MAX) &&
    apiKey.length > 0 &&
    !saveLoading;

  const handleConnect = async () => {
    if (!canSubmit || !provider || !providerData) return;
    if (mode === "change-key" && !providerId) return;
    setError(null);
    setSaveLoading(true);
    onLoadingChange?.(true);
    try {
      const updated =
        mode === "change-key" && providerId
          ? await providerService.changeApiKey(providerId, apiKey)
          : await providerService.connect(activeWorkspaceId, {
              provider_key: providerData.key,
              api_key: apiKey,
              name: name.trim(),
            });
      setApiKey("");
      onConnected?.(updated);
      router.refresh();
      onDone?.();
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to connect provider"));
    } finally {
      setSaveLoading(false);
      onLoadingChange?.(false);
    }
  };

  return {
    mode,
    providerData,
    link,
    name,
    setName,
    apiKey,
    setApiKey,
    error,
    saveLoading,
    canSubmit,
    handleConnect,
  };
}

export type ConnectProviderFormState = ReturnType<typeof useConnectProviderForm>;

export function ConnectProviderFormContent({
  state,
}: {
  state: ConnectProviderFormState;
}) {
  const { providerData, link, mode, error, saveLoading } = state;
  if (!providerData || !link) return null;

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <ProviderLogo providerKey={providerData.key} size="sm" />
          {mode === "change-key" ? `Change ${providerData.label} API key` : providerData.label}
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
      </DialogHeader>
      <form
        className="w-full"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void state.handleConnect();
        }}
      >
        <FieldGroup>
          {mode === "connect" && (
            <Field>
              <FieldLabel htmlFor="provider-alias">Alias (Multiple {providerData.label} accounts possible)</FieldLabel>
              <Input
                id="provider-alias"
                value={state.name}
                onChange={(event) => state.setName(event.target.value)}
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
              value={state.apiKey}
              onChange={(event) => state.setApiKey(event.target.value)}
              disabled={saveLoading}
              required
            />
          </Field>
          {error && <p className="text-sm text-destructive break-all">{error}</p>}
        </FieldGroup>
        <button type="submit" className="hidden" />
      </form>
    </>
  );
}

export function ConnectProviderActions({
  state,
  onCancel,
}: {
  state: ConnectProviderFormState;
  onCancel: () => void;
}) {
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        disabled={state.saveLoading}
        onClick={onCancel}
      >
        Cancel
      </Button>
      <Button
        type="button"
        className="w-full"
        loading={state.saveLoading}
        disabled={!state.canSubmit}
        onClick={() => void state.handleConnect()}
      >
        {state.mode === "change-key" ? "Change API key" : "Connect"}
      </Button>
    </>
  );
}

export default function ConnectProviderDialog({
  activeWorkspaceId,
  provider,
  open,
  onOpenChange,
  onConnected,
  mode = "connect",
  providerId,
}: ConnectProviderDialogProps) {
  const state = useConnectProviderForm({
    activeWorkspaceId,
    provider,
    mode,
    providerId,
    onConnected,
    onDone: () => onOpenChange?.(false),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange?.(next);
      }}
    >
      <DialogContent showCloseButton={!state.saveLoading}>
        <ConnectProviderFormContent state={state} />
        <DialogFooter>
          <ConnectProviderActions
            state={state}
            onCancel={() => onOpenChange?.(false)}
          />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
