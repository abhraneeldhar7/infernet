"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";

import { CheckIcon, CopyIcon, KeySquareIcon, PlusIcon, TriangleIcon } from "lucide-react";
import { toast } from "sonner";

import { buildPreviewCard, NEW_CARD_DEFAULTS } from "@/lib/defaults/card";
import { getErrorMessage } from "@/lib/errors";
import type { Card, Model, User, Workspace } from "@/lib/entity";
import { cardService, type CardDetails } from "@/lib/services/card";
import { providerService, type ProviderInfo, type UserProviderDetails } from "@/lib/services/provider";
import { cn, copyToClipboard, formatNumber } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ConnectProviderDialog from "@/components/providers/connect-provider-dialog";
import { ModelPicker, type ModelPickerOption } from "@/components/cards/model-picker";
import { ProviderLogo } from "@/components/ui/provider-logo";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

type UseCreateCardFormOptions = {
  activeWorkspace: Workspace;
  user: User;
  catalogue: ProviderInfo[];
  connectedUserProviders: UserProviderDetails[];
  setConnectedUserProviders?: Dispatch<SetStateAction<UserProviderDetails[]>>;
  card: CreateCardFormCard;
  setCard: Dispatch<SetStateAction<CreateCardFormCard>>;
  onComplete: (card: CardDetails) => void | Promise<void>;
};

export type CreateCardStep = "form" | "connect" | "key";
export type CreateCardStepDirection = "forward" | "backward";

export type CreateCardFormCard = Pick<
  Card,
  "name" | "mode" | "allowed_provider_ids" | "fixed_model_id" | "token_limit" | "token_limit_window"
>;

export function useCreateCardForm({
  activeWorkspace,
  user,
  catalogue,
  connectedUserProviders,
  setConnectedUserProviders,
  card,
  setCard,
  onComplete,
}: UseCreateCardFormOptions) {
  const updateCard = (updates: Partial<CreateCardFormCard>) => {
    setCard((previous) => ({ ...previous, ...updates }));
  };
  const [modelsByProvider, setModelsByProvider] = useState<Record<string, Model[]>>({});
  const [modelsLoading, setModelsLoading] = useState(false);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [connectProviderKey, setConnectProviderKey] = useState<string | null>(null);
  const [stepDirection, setStepDirection] = useState<CreateCardStepDirection>("forward");
  const [saveLoading, setSaveLoading] = useState(false);
  const [createdCard, setCreatedCard] = useState<CardDetails | null>(null);

  const step: CreateCardStep = apiKey !== null ? "key" : connectProviderKey !== null ? "connect" : "form";
  const connectProvider = catalogue.find((item) => item.provider_data.key === connectProviderKey) ?? null;

  useEffect(() => {
    if (card.mode !== "fixed") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setModelsLoading(false);
      return;
    }
    let active = true;
    const uncachedIds = card.allowed_provider_ids.filter(
      (id) => !(id in modelsByProvider),
    );
    if (uncachedIds.length === 0) return;
    setModelsLoading(true);
    let completed = 0;
    for (const providerId of uncachedIds) {
      void providerService
        .models(providerId)
        .then((models) => {
          if (!active) return;
          setModelsByProvider((previous) => ({ ...previous, [providerId]: models }));
          completed++;
          if (completed === uncachedIds.length) setModelsLoading(false);
        })
        .catch((caught) => {
          completed++;
          if (completed === uncachedIds.length) setModelsLoading(false);
          toast.error(getErrorMessage(caught, "Failed to load models"));
        });
    }
    return () => {
      active = false;
    };
  }, [card.allowed_provider_ids, card.mode, modelsByProvider]);

  const toggleProvider = (providerId: string, checked: boolean) => {
    setCard((previous) => {
      if (checked) {
        return previous.allowed_provider_ids.includes(providerId)
          ? previous
          : {
            ...previous,
            allowed_provider_ids: [...previous.allowed_provider_ids, providerId],
          };
      }
      return {
        ...previous,
        allowed_provider_ids: previous.allowed_provider_ids.filter((id) => id !== providerId),
      };
    });
  };

  const modelOptions = useMemo<ModelPickerOption[]>(() => {
    const options: ModelPickerOption[] = [];
    for (const providerId of card.allowed_provider_ids) {
      for (const model of modelsByProvider[providerId] ?? []) {
        options.push({
          model_id: model.model_id,
          model_key: model.model_key,
          display_name: model.display_name || model.model_key,
          provider_key: model.provider_key,
        });
      }
    }
    return options;
  }, [card.allowed_provider_ids, modelsByProvider]);

  const selectedFixedModel =
    modelOptions.find((item) => item.model_id === card.fixed_model_id) ?? null;

  const previewCard = buildPreviewCard({
    name: card.name,
    mode: card.mode,
    fixedModelId: selectedFixedModel?.model_id ?? null,
    modelName: selectedFixedModel?.display_name ?? null,
    tokenLimit: card.token_limit,
  });

  const canSubmit =
    card.allowed_provider_ids.length > 0 &&
    (card.mode !== "fixed" || card.fixed_model_id !== null) &&
    !saveLoading;

  const submit = async () => {
    if (saveLoading || !canSubmit) return;
    setSaveLoading(true);
    try {
      const res = await cardService.create(activeWorkspace.workspace_id, {
        workspace_id: activeWorkspace.workspace_id,
        owner_id: user.user_id,
        key_hash: "garbage",
        name: card.name,
        mode: card.mode,
        allowed_provider_ids: card.allowed_provider_ids,
        fixed_model_id: selectedFixedModel?.model_id ?? null,
        token_limit: card.token_limit,
        token_limit_window: card.token_limit === null ? null : card.token_limit_window,
      });
      setStepDirection("forward");
      setApiKey(res.api_key);
      setCreatedCard(res.card);
    } catch {
      // error shown by screen component
    } finally {
      setSaveLoading(false);
    }
  };

  const finishCopy = async () => {
    if (!createdCard) return false;
    try {
      await onComplete(createdCard);
      return true;
    } catch {
      setStepDirection("backward");
      setApiKey(null);
      return false;
    }
  };

  const handleProviderConnected = useCallback(
    (updated: UserProviderDetails) => {
      setConnectedUserProviders?.((previous) => {
        const existingIndex = previous.findIndex((item) => item.provider_id === updated.provider_id);
        if (existingIndex >= 0) {
          const next = [...previous];
          next[existingIndex] = updated;
          return next;
        }
        return [...previous, updated];
      });
      setCard((previous) =>
        previous.allowed_provider_ids.includes(updated.provider_id)
          ? previous
          : {
            ...previous,
            allowed_provider_ids: [...previous.allowed_provider_ids, updated.provider_id],
          },
      );
    },
    [setConnectedUserProviders, setCard],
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
    card,
    updateCard,
    toggleProvider,
    modelOptions,
    selectedFixedModel,
    modelsLoading,
    modelsByProvider,
    previewCard,
    canSubmit,
    saveLoading,
    submit,
    apiKey,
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

const modeItems = [
  { value: "auto", label: "Auto" },
  { value: "free", label: "Free" },
  { value: "fixed", label: "Fixed" },
];

type CreateCardFormProps = {
  form: CreateCardFormState;
};

export default function CreateCardForm({ form }: CreateCardFormProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <form
      className="mt-5"
      onSubmit={(event) => {
        event.preventDefault();
        void form.submit();
      }}
    >

      <FieldGroup>
        <div className="flex md:flex-row flex-col gap-5 md:gap-3">
          <Field className="fadeInUp" style={{ animationDelay: "200ms" }}>
            <FieldLabel htmlFor="card-name">Card name</FieldLabel>
            <Input
              id="card-name"
              placeholder="name of your app"
              value={form.card.name}
              disabled={form.saveLoading}
              onChange={(event) => form.updateCard({ name: event.target.value })}
            />
          </Field>
          <Field className="fadeInUp" style={{ animationDelay: "300ms" }}>
            <FieldLabel htmlFor="mode-select">Mode</FieldLabel>
            <Select
              items={modeItems}
              value={form.card.mode}
              onValueChange={(value) => {
                if (value === "auto" || value === "free" || value === "fixed") {
                  form.updateCard({ mode: value });
                }
              }}
              disabled={form.saveLoading}
            >
              <SelectTrigger id="mode-select" className="w-full h-9">
                <SelectValue placeholder="Select mode" />
              </SelectTrigger>
              <SelectContent className="w-full">
                <SelectGroup>
                  {modeItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        </div>



        <div className="fadeInUp w-full flex flex-col gap-5" style={{ animationDelay: "350ms" }}>
          {form.card.mode === "fixed" && (
            <Field className="fadeInUp w-full" style={{ animationDelay: "375ms" }}>
              <FieldLabel htmlFor="fixed-model-select">Model</FieldLabel>
              {form.card.allowed_provider_ids.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Select at least one allowed provider
                </p>
              ) : (
                <div className="flex items-center gap-2">
                  {form.modelsLoading && <Spinner size={14} />}
                  <ModelPicker
                    id="fixed-model-select"
                    models={form.modelOptions}
                    selected={form.selectedFixedModel}
                    disabled={form.modelsLoading || form.saveLoading}
                    onSelect={(modelId) => form.updateCard({ fixed_model_id: modelId })}
                  />
                </div>
              )}
            </Field>
          )}

          <div className="space-y-2.5">
            <Label>Allowed providers</Label>
            <div className="space-y-3">
              {form.connectedUserProviders.length === 0 && (
                <p className="text-sm text-muted-foreground">No providers connected</p>
              )}
              {form.connectedUserProviders.map((provider) => (
                <div key={provider.provider_id} className="flex items-center justify-between gap-2 py-1">
                  <div className="flex items-center gap-3">
                    <ProviderLogo providerKey={provider.provider_key} size="sm" />
                    <span className="text-sm leading-none">{provider.name}</span>
                  </div>
                  <Switch
                    checked={form.card.allowed_provider_ids.includes(provider.provider_id)}
                    disabled={form.saveLoading}
                    onCheckedChange={(checked) =>
                      form.toggleProvider(provider.provider_id, checked)
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="items-center gap-2 w-full flex">
            <div className="w-5 border-t" />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={form.saveLoading}
              onClick={() => setShowAdvanced((previous) => !previous)}
            >
              Advanced
              <TriangleIcon fill="var(--foreground)" className={cn("size-2 transition-all", showAdvanced ? "rotate-0" : "rotate-180")} />
            </Button>
            <div className="flex-1 border-t " />
          </div>

          {showAdvanced && (
            <>
              <ProviderConnectPopover form={form} />
              <Field className="w-full">
                <div className="flex gap-3 w-full items-start">
                  <div className="space-y-4 flex-1">
                    <div className="flex items-center gap-3 md:flex-row flex-col justify-between md:text-right text-center">
                      <div className="flex gap-3 items-center">
                        <Label htmlFor="token-limit">Token Limit</Label>
                        <Switch
                          defaultChecked={false}
                          checked={form.card.token_limit !== null}
                          disabled={form.saveLoading}
                          onCheckedChange={(checked) =>
                            form.updateCard({
                              token_limit: checked ? NEW_CARD_DEFAULTS.token_limit : null,
                            })
                          }
                        />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {form.card.token_limit === null
                          ? "No token limit on this card"
                          : form.card.token_limit_window
                            ? `Limit is ${formatNumber(form.card.token_limit)} tokens per ${form.card.token_limit_window}`
                            : `Limit is ${formatNumber(form.card.token_limit)} tokens forever`}
                      </p>
                    </div>
                    {form.card.token_limit !== null && (
                      <div className="flex items-center">
                        <Input
                          id="token-limit"
                          type="text"
                          inputMode="numeric"
                          placeholder="token limit"
                          value={form.card.token_limit}
                          disabled={form.saveLoading}
                          onChange={(event) => {
                            const digits = event.target.value.replace(/\D/g, "");
                            form.updateCard({
                              token_limit: digits === "" ? 0 : Math.max(0, Number(digits)),
                            });
                          }}
                          className="w-full md:w-fit rounded-r-[0px]"
                        />
                        <Select
                          items={windowItems}
                          value={form.card.token_limit_window ?? "forever"}
                          disabled={form.saveLoading}
                          onValueChange={(value) => {
                            if (value === "day" || value === "month") {
                              form.updateCard({ token_limit_window: value });
                            } else if (value === "forever") {
                              form.updateCard({ token_limit_window: null });
                            }
                          }}
                        >
                          <SelectTrigger id="limit-window-select" className="w-fit h-9 rounded-l-[0px]">
                            <SelectValue placeholder="window" />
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
                </div>
              </Field>
            </>
          )}
        </div>
      </FieldGroup>
    </form>
  );
}

function ProviderConnectPopover({ form }: { form: CreateCardFormState }) {
  const [popoverOpen, setPopoverOpen] = useState(false);

  return (
    <div className="w-fit">
      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        <PopoverTrigger render={<Button type="button" size="sm" variant="secondary" />}>
          <PlusIcon />
          Connect provider
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 p-1">
          {form.catalogue.map((item) => {
            const { provider_data } = item;
            const connected = form.connectedUserProviders.find(
              (provider) => provider.provider_key === provider_data.key,
            );
            if (connected) {
              return (
                <div
                  key={provider_data.key}
                  className="flex items-center justify-between gap-2 rounded-sm p-1.5"
                >
                  <span className="flex items-center gap-2">
                    <ProviderLogo providerKey={provider_data.key} size="sm" />
                    <span className="text-sm">{provider_data.label}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">Connected</span>
                </div>
              );
            }
            return (
              <div
                key={provider_data.key}
                className="flex items-center justify-between gap-2 rounded-sm p-1.5 hover:bg-muted"
              >
                <div className="flex items-center gap-2">
                  <ProviderLogo providerKey={provider_data.key} size="sm" />
                  <span className="text-sm">{provider_data.label}</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={form.saveLoading}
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
  );
}


export function CreateCardProviderConnectDialog({
  activeWorkspaceId,
  form,
  variant = "dialog",
  onLoadingChange,
  onConnected,
}: {
  activeWorkspaceId: string;
  form: CreateCardFormState;
  variant?: "dialog" | "inline";
  onLoadingChange?: (loading: boolean) => void;
  onConnected?: (provider: UserProviderDetails) => void;
}) {
  if (!form.connectProvider) return null;

  const handleConnected = (updated: UserProviderDetails) => {
    form.handleProviderConnected(updated);
    onConnected?.(updated);
  };

  if (variant === "inline") {
    return (
      <ConnectProviderDialog
        activeWorkspaceId={activeWorkspaceId}
        provider={form.connectProvider}
        inline
        onConnected={handleConnected}
        onClose={form.cancelConnect}
        onLoadingChange={onLoadingChange}
      />
    );
  }

  return (
    <ConnectProviderDialog
      activeWorkspaceId={activeWorkspaceId}
      provider={form.connectProvider}
      open={form.step === "connect"}
      onOpenChange={(next) => {
        if (!next) form.cancelConnect();
      }}
      onConnected={handleConnected}
    />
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
  const [copied, setCopied] = useState(false);

  const copyKey = async () => {
    setCopied(await copyToClipboard(form.apiKey ?? ""));
  };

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
      <Button className="w-25" type="button" onClick={() => void copyKey()}>
        {copied ? (
          <>Copied <CheckIcon /></>
        ) : (
          <>Copy <CopyIcon /></>
        )}
      </Button>
    </div>
  );
}

export function SaveCardKeyButton({ form }: { form: CreateCardFormState }) {
  const [finishing, setFinishing] = useState(false);

  const handleFinish = async () => {
    if (finishing) return;
    setFinishing(true);
    const completed = await form.finishCopy();
    if (!completed) setFinishing(false);
  };

  return (
    <Button
      type="button"
      className="w-full bg-background"
      variant="secondary"
      loading={finishing}
      disabled={finishing}
      onClick={() => void handleFinish()}
    >
      I have copied the key
    </Button>
  );
}

export function SaveCardKeyDialog({ form }: { form: CreateCardFormState }) {
  return (
    <Dialog open={form.step === "key"} onOpenChange={() => { }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <SaveCardKeyHeader />
        </DialogHeader>
        <SaveCardKeyFields form={form} />
        <DialogFooter grid={false}>
          <SaveCardKeyButton form={form} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
      className={cn("w-full", className)}
      size="lg"
      loading={loading}
      onClick={onClick}
    >
      Continue
    </Button>
  );
}
