"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

import Image from "next/image";
import { CheckIcon, CopyIcon, KeySquareIcon, PlusIcon, XIcon } from "lucide-react";
import { toast } from "sonner";

import { buildPreviewCard, NEW_CARD_DEFAULTS } from "@/lib/defaults/card";
import { getErrorMessage } from "@/lib/errors";
import { providerLogos, type ProviderLogoKey } from "@/lib/providers-catalog";
import type { CardInference, Model, TokenLimitWindow, User, UserProvider, Workspace } from "@/lib/schema";
import { cardService, type CardInferenceWithNames, type CardWithNames } from "@/lib/services/card";
import { providerService, type ProviderInfo } from "@/lib/services/provider";
import { cn, copyToClipboard, formatNumber } from "@/lib/utils";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

type UseCreateCardFormOptions = {
  activeWorkspace: Workspace;
  user: User;
  catalogue: ProviderInfo[];
  connectedUserProviders: UserProvider[];
  setConnectedUserProviders: Dispatch<SetStateAction<UserProvider[]>>;
  onComplete: (card: CardWithNames) => void | Promise<void>;
};

export type CreateCardStep = "form" | "connect" | "key";
export type CreateCardStepDirection = "forward" | "backward";

export function useCreateCardForm({
  activeWorkspace,
  user,
  catalogue,
  connectedUserProviders,
  setConnectedUserProviders,
  onComplete,
}: UseCreateCardFormOptions) {
  const [cardName, setCardName] = useState(NEW_CARD_DEFAULTS.name);
  const [inference, setInference] = useState<CardInference[]>([]);
  const [modelsByProvider, setModelsByProvider] = useState<Record<string, Model[]>>({});
  const modelsCache = useRef<Record<string, Model[]>>({});
  const [initialLoading, setInitialLoading] = useState(connectedUserProviders.length > 0);
  const [pendingProviderId, setPendingProviderId] = useState<string | null>(null);
  const [tokenLimit, setTokenLimit] = useState<number | null>(NEW_CARD_DEFAULTS.token_limit);
  const [tokenWindow, setTokenWindow] = useState<TokenLimitWindow | null>(NEW_CARD_DEFAULTS.token_limit_window);
  const [copied, setCopied] = useState(false);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [connectProviderKey, setConnectProviderKey] = useState<string | null>(null);
  const [stepDirection, setStepDirection] = useState<CreateCardStepDirection>("forward");
  const [loading, setLoading] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [createdCard, setCreatedCard] = useState<CardWithNames | null>(null);

  const step: CreateCardStep = apiKey !== null ? "key" : connectProviderKey !== null ? "connect" : "form";
  const connectProvider =
    catalogue.find((item) => item.provider_data.key === connectProviderKey) ?? null;

  const loadModels = useCallback(async (providerId: string) => {
    const cached = modelsCache.current[providerId];
    if (cached) return cached;
    const data = await providerService.models(providerId);
    modelsCache.current[providerId] = data;
    setModelsByProvider((prev) => ({ ...prev, [providerId]: data }));
    return data;
  }, []);

  const pickDefaultModel = useCallback(
    (provider: UserProvider, models: Model[]) => {
      const defaultModelId = catalogue.find(
        (item) => item.provider_data.key === provider.provider_key,
      )?.provider_data.default_model;
      return models.find((item) => item.model_id === defaultModelId) ?? models[0] ?? null;
    },
    [catalogue],
  );

  const addProvider = useCallback(
    async (provider: UserProvider) => {
      setPendingProviderId(provider.provider_id);
      try {
        const models = await loadModels(provider.provider_id);
        const model = pickDefaultModel(provider, models);
        if (!model) return false;
        setInference((prev) => [
          ...prev,
          { provider_id: provider.provider_id, model_id: model.model_id },
        ]);
        return true;
      } catch (caught) {
        toast.error(getErrorMessage(caught, "Failed to load models"));
        return false;
      } finally {
        setPendingProviderId(null);
      }
    },
    [loadModels, pickDefaultModel],
  );

  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current) return;
    if (connectedUserProviders.length === 0) return;
    initialized.current = true;
    const provider = connectedUserProviders[0];
    void Promise.resolve()
      .then(() => addProvider(provider))
      .finally(() => setInitialLoading(false));
  }, [addProvider, connectedUserProviders]);

  const removeEntry = (index: number) => {
    setInference((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const updateEntryModel = (index: number, modelId: string) => {
    setInference((prev) =>
      prev.map((entry, i) => (i === index ? { ...entry, model_id: modelId } : entry)),
    );
  };

  const updateEntryProvider = async (index: number, providerId: string) => {
    const provider = connectedUserProviders.find((item) => item.provider_id === providerId);
    if (!provider) return;

    setInference((prev) =>
      prev.map((entry, i) =>
        i === index ? { provider_id: provider.provider_id, model_id: "" } : entry,
      ),
    );

    try {
      const models = await loadModels(provider.provider_id);
      const model = pickDefaultModel(provider, models);
      if (!model) return;
      setInference((prev) =>
        prev.map((entry, i) =>
          i === index && entry.provider_id === providerId && !entry.model_id
            ? { ...entry, model_id: model.model_id }
            : entry,
        ),
      );
    } catch (caught) {
      toast.error(getErrorMessage(caught, "Failed to load models"));
      setModelsByProvider((prev) => ({ ...prev, [providerId]: prev[providerId] ?? [] }));
    }
  };

  const previewInference: CardInferenceWithNames[] = inference.map((entry) => {
    const provider = connectedUserProviders.find((item) => item.provider_id === entry.provider_id);
    const model = modelsByProvider[entry.provider_id]?.find((item) => item.model_id === entry.model_id);
    return {
      ...entry,
      provider_name: provider?.name ?? "",
      model_name: model?.display_name ?? null,
    };
  });

  const previewCard = buildPreviewCard({
    activeWorkspace,
    user,
    name: cardName,
    inference: previewInference,
    tokenLimit,
    tokenWindow,
  });

  const canSubmit = inference.length > 0 && inference.every((entry) => Boolean(entry.model_id)) && !loading;

  const submit = async () => {
    if (loading || !canSubmit) return;
    setLoading(true);
    try {
      const res = await cardService.create(activeWorkspace.workspace_id, {
        owner_id: user.user_id,
        name: cardName,
        inference,
        token_limit: tokenLimit,
        token_limit_window: tokenLimit === null ? null : tokenWindow,
      });
      setStepDirection("forward");
      setApiKey(res.api_key);
      setCreatedCard({
        ...res.card,
        owner_name: user.name,
        inference: res.card.inference.map((entry, index) => ({
          ...entry,
          provider_name: previewInference[index]?.provider_name ?? "",
          model_name: previewInference[index]?.model_name ?? null,
        })),
        used_tokens: 0,
      });
    } catch {
      // error shown by screen component
    } finally {
      setLoading(false);
    }
  };

  const copyKey = async () => {
    if (!apiKey) return;
    setCopied(await copyToClipboard(apiKey));
  };

  const finishCopy = async () => {
    if (finishing) return;
    setFinishing(true);
    try {
      if (!createdCard) {
        setFinishing(false);
        return;
      }
      await onComplete(createdCard);
    } catch {
      setStepDirection("backward");
      setApiKey(null);
      setFinishing(false);
    }
  };

  const handleProviderConnected = useCallback(
    (updated: UserProvider) => {
      setConnectedUserProviders((prev: UserProvider[]) => {
        const existing = prev.findIndex((p: UserProvider) => p.provider_id === updated.provider_id);
        if (existing >= 0) {
          const next = [...prev];
          next[existing] = updated;
          return next;
        }
        return [...prev, updated];
      });
    },
    [setConnectedUserProviders],
  );

  const startConnect = (providerKey: string) => {
    setStepDirection("forward");
    setConnectProviderKey(providerKey);
  };

  const cancelConnect = () => {
    setStepDirection("backward");
    setConnectProviderKey(null);
  };

  return {
    activeWorkspace,
    user,
    catalogue,
    connectedUserProviders,
    cardName,
    setCardName,
    inference,
    modelsByProvider,
    initialLoading,
    pendingProviderId,
    addProvider,
    removeEntry,
    updateEntryModel,
    updateEntryProvider,
    tokenLimit,
    setTokenLimit,
    tokenWindow,
    setTokenWindow,
    previewCard,
    canSubmit,
    loading,
    submit,
    apiKey,
    copied,
    copyKey,
    finishing,
    finishCopy,
    step,
    stepDirection,
    connectProvider,
    startConnect,
    cancelConnect,
    handleProviderConnected,
  };
}

export type CreateCardFormState = ReturnType<typeof useCreateCardForm>;

const windowItems = [
  { value: "day", label: "Day" },
  { value: "month", label: "Month" },
  { value: "forever", label: "Forever" },
];

type CreateCardFormProps = {
  form: CreateCardFormState;
};

export default function CreateCardForm({ form }: CreateCardFormProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const providerItems = form.connectedUserProviders.map((provider) => ({
    value: provider.provider_id,
    label: provider.name,
  }));

  return (
    <form
      className="mt-5"
      onSubmit={(event) => {
        event.preventDefault();
        void form.submit();
      }}
    >
      <FieldGroup>
        <Field className="fadeInUp" style={{ animationDelay: "200ms" }}>
          <FieldLabel htmlFor="card-name">Card name</FieldLabel>
          <Input
            id="card-name"
            placeholder="name of your app"
            value={form.cardName}
            onChange={(event) => form.setCardName(event.target.value)}
          />
        </Field>
        <Field className="fadeInUp w-full" style={{ animationDelay: "300ms" }}>
          <div className="space-y-2">
            {form.initialLoading && form.inference.length === 0 ? (
              <Skeleton className="h-10 w-full" />
            ) : (
              form.inference.map((entry, index) => {
                const provider = form.connectedUserProviders.find(
                  (item) => item.provider_id === entry.provider_id,
                );
                const models = form.modelsByProvider[entry.provider_id];
                const modelItems = (models ?? []).map((model) => ({
                  value: model.model_id,
                  label: model.display_name,
                }));
                return (
                  <div key={`${entry.provider_id}-${index}`} className="flex items-end gap-2">
                    <div className="space-y-1.5 flex-1">
                      <FieldLabel htmlFor={`provider-select-${index}`}>Provider</FieldLabel>
                      <Combobox
                        items={providerItems}
                        value={providerItems.find((item) => item.value === entry.provider_id) ?? null}
                        onValueChange={(value) => {
                          if (value) void form.updateEntryProvider(index, value.value);
                        }}
                        isItemEqualToValue={(item, value) => item.value === value.value}
                      >
                        <ComboboxInput
                          id={`provider-select-${index}`}
                          placeholder="Select provider"
                          className="w-full"
                        />
                        <ComboboxContent>
                          <ComboboxEmpty>No providers found.</ComboboxEmpty>
                          <ComboboxList>
                            {(item) => (
                              <ComboboxItem key={item.value} value={item}>
                                {item.label}
                              </ComboboxItem>
                            )}
                          </ComboboxList>
                        </ComboboxContent>
                      </Combobox>
                    </div>
                    <div className="space-y-1.5 flex-1">
                      <FieldLabel htmlFor={`model-select-${index}`}>Model</FieldLabel>
                      {models ? (
                        <Combobox
                          items={modelItems}
                          value={modelItems.find((item) => item.value === entry.model_id) ?? null}
                          onValueChange={(value) => {
                            if (value) form.updateEntryModel(index, value.value);
                          }}
                          isItemEqualToValue={(item, value) => item.value === value.value}
                          disabled={!provider}
                        >
                          <ComboboxInput
                            id={`model-select-${index}`}
                            placeholder="Select model"
                            className="w-full"
                            disabled={!provider}
                          />
                          <ComboboxContent>
                            <ComboboxEmpty>No models found.</ComboboxEmpty>
                            <ComboboxList>
                              {(item) => (
                                <ComboboxItem key={item.value} value={item}>
                                  {item.label}
                                </ComboboxItem>
                              )}
                            </ComboboxList>
                          </ComboboxContent>
                        </Combobox>
                      ) : (
                        <Skeleton className="h-[33px] w-full" />
                      )}
                    </div>
                    {form.inference.length > 1 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => form.removeEntry(index)}
                      >
                        <XIcon />
                      </Button>
                    )}
                  </div>
                );
              })
            )}
            {form.inference.length === 0 && !form.initialLoading && (
              <p className="text-sm text-muted-foreground">No models selected</p>
            )}
            <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
              <PopoverTrigger render={<Button type="button" size="sm" />}>
                <PlusIcon />
                Add model
              </PopoverTrigger>
              <PopoverContent align="start" className="w-72 p-1">
                {form.catalogue.map((item) => {
                  const { provider_data } = item;
                  const logo = providerLogos[provider_data.key as ProviderLogoKey];
                  const connected = form.connectedUserProviders.find(
                    (provider) => provider.provider_key === provider_data.key,
                  );
                  if (connected) {
                    return (
                      <button
                        key={provider_data.key}
                        type="button"
                        disabled={form.pendingProviderId !== null}
                        onClick={async () => {
                          const added = await form.addProvider(connected);
                          if (added) setPopoverOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-sm p-1.5 text-left hover:bg-muted disabled:opacity-60"
                      >
                        <span className="flex items-center gap-2">
                          <Image
                            src={logo.src}
                            alt={provider_data.label}
                            width={48}
                            height={48}
                            className={cn(
                              "size-6 object-contain",
                              logo.light_invert && "invert dark:invert-0",
                              logo.dark_invert && "invert-0 dark:invert",
                            )}
                          />
                          <span className="text-sm">{provider_data.label}</span>
                        </span>
                        {form.pendingProviderId === connected.provider_id && (
                          <Skeleton className="size-3 rounded-full" />
                        )}
                      </button>
                    );
                  }
                  return (
                    <div
                      key={provider_data.key}
                      className="flex items-center justify-between gap-2 rounded-sm p-1.5 hover:bg-muted"
                    >
                      <div className="flex items-center gap-2">
                        <Image
                          src={logo.src}
                          alt={provider_data.label}
                          width={48}
                          height={48}
                          className={cn(
                            "size-6 object-contain",
                            logo.light_invert && "invert dark:invert-0",
                            logo.dark_invert && "invert-0 dark:invert",
                          )}
                        />
                        <span className="text-sm">{provider_data.label}</span>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setPopoverOpen(false);
                          form.startConnect(provider_data.key);
                        }}
                      >
                        Connect
                      </Button>
                    </div>
                  );
                })}
              </PopoverContent>
            </Popover>
          </div>
        </Field>
        <Field className="fadeInUp w-full" style={{ animationDelay: "400ms" }}>
          <div className="flex gap-3 w-full">
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2">
                <FieldLabel htmlFor="token-limit">Token Limit</FieldLabel>
                <Switch
                  checked={form.tokenLimit !== null}
                  onCheckedChange={(checked) =>
                    form.setTokenLimit(checked ? NEW_CARD_DEFAULTS.token_limit : null)
                  }
                />
              </div>
              {form.tokenLimit !== null && (
                <Input
                  id="token-limit"
                  type="text"
                  inputMode="numeric"
                  placeholder="token limit"
                  value={form.tokenLimit}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, "");
                    form.setTokenLimit(digits === "" ? 0 : Math.max(0, Number(digits)));
                  }}
                  className="h-8.5"
                />
              )}
            </div>
            {form.tokenLimit !== null && (
              <div className="space-y-1.5 flex-1">
                <FieldLabel htmlFor="limit-window-select">Limit window</FieldLabel>
                <Select
                  items={windowItems}
                  value={form.tokenWindow ?? "forever"}
                  onValueChange={(value) => {
                    if (value === "day" || value === "month") {
                      form.setTokenWindow(value);
                    } else if (value === "forever") {
                      form.setTokenWindow(null);
                    }
                  }}
                >
                  <SelectTrigger id="limit-window-select" className="w-full">
                    <SelectValue placeholder="Select window" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {windowItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <p className={cn("text-sm text-muted-foreground text-center", form.tokenLimit === null && "text-left")}>
            {form.tokenLimit === null
              ? "No token limit on this card"
              : form.tokenWindow
                ? `Limit is ${formatNumber(form.tokenLimit)} tokens per ${form.tokenWindow}`
                : `Limit is ${formatNumber(form.tokenLimit)} tokens forever`}
          </p>
        </Field>
      </FieldGroup>
    </form>
  );
}

export function SaveCardKeyHeader() {
  return (
    <>
      <DialogTitle>Save your key</DialogTitle>
      <DialogDescription>This key will power any app that supports infernet.</DialogDescription>
    </>
  );
}

export function SaveCardKeyFields({ form }: { form: CreateCardFormState }) {
  return (
    <div className="mt-3 flex gap-2">
      <div className="relative flex-1">
        <Input
          type="password"
          value={form.apiKey ?? ""}
          onChange={() => { }}
          className="w-full bg-background pl-9"
        />
        <div className="absolute top-0 left-0 h-full z-2 p-2.5 flex items-center justify-center text-muted-foreground">
          <KeySquareIcon size={18} />
        </div>
      </div>
      <Button className="w-25" type="button" onClick={() => void form.copyKey()}>
        {form.copied ? (
          <>Copied <CheckIcon /></>
        ) : (
          <>Copy <CopyIcon /></>
        )}
      </Button>
    </div>
  );
}

export function SaveCardKeyButton({ form }: { form: CreateCardFormState }) {
  return (
    <Button
      type="button"
      className="w-full bg-background"
      variant="secondary"
      loading={form.finishing}
      disabled={form.finishing}
      onClick={() => void form.finishCopy()}
    >
      I have copied the key
    </Button>
  );
}

type CreateCardButtonProps = {
  className?: string;
  loading?: boolean;
  disabled?: boolean;
  onClick?: () => void;
};

export function CreateCardButton({
  className,
  loading,
  disabled,
  onClick,
}: CreateCardButtonProps) {
  return (
    <Button
      type="button"
      disabled={disabled}
      className={cn("w-full mt-4", className)}
      size="lg"
      loading={loading}
      onClick={onClick}
    >
      Continue
    </Button>
  );
}
