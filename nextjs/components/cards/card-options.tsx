"use client";

import { useMemo } from "react";

import { ModelPicker, type ModelPickerOption } from "@/components/cards/model-picker";
import ConnectedProviders from "@/components/providers/connected-providers";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { NEW_CARD_DEFAULTS } from "@/lib/defaults/card";
import type { InferenceMode, Model, UsageLog } from "@/lib/entity";
import type { CardDetails } from "@/lib/services/card";
import type { ProviderInfo, UserProviderDetails } from "@/lib/services/provider";
import { cn, formatNumber } from "@/lib/utils";

const MODES: { value: InferenceMode; title: string; description: string }[] = [
  {
    value: "auto",
    title: "Auto",
    description: "Uses the requested model when available, then picks the best suitable model.",
  },
  {
    value: "free",
    title: "Free",
    description: "Only uses free models from the allowed providers.",
  },
  {
    value: "fixed",
    title: "Fixed",
    description: "Always uses one selected model.",
  },
];

const windowItems = [
  { value: "day", label: "Day" },
  { value: "month", label: "Month" },
  { value: "forever", label: "Forever" },
];

type CardModeSelectorProps = {
  card: CardDetails;
  onChange: (changes: Partial<CardDetails>) => void;
  disabled: boolean;
  connectedUserProviders: UserProviderDetails[];
  modelsByProvider: Record<string, Model[]>;
};

export function CardModeSelector({
  card,
  onChange,
  disabled,
  connectedUserProviders,
  modelsByProvider,
}: CardModeSelectorProps) {
  const allowedProviderIds = card.allowed_provider_ids;
  const allowedModelOptions = useMemo<ModelPickerOption[]>(() => {
    const grouped = new Map<string, ModelPickerOption>();
    for (const providerId of allowedProviderIds) {
      const provider = connectedUserProviders.find(
        (item) => item.provider_id === providerId,
      );
      if (!provider) continue;
      for (const model of modelsByProvider[providerId] ?? []) {
        if (grouped.has(model.model_id)) continue;
        grouped.set(model.model_id, {
          model_id: model.model_id,
          model_key: model.model_key,
          display_name: model.display_name || model.model_key,
          provider_key: provider.provider_key,
        });
      }
    }
    return [...grouped.values()].sort((a, b) =>
      a.display_name.localeCompare(b.display_name),
    );
  }, [allowedProviderIds, connectedUserProviders, modelsByProvider]);

  const findSelectedModel = (modelId: string | null): ModelPickerOption | null => {
    if (!modelId) return null;
    const allowed = allowedModelOptions.find(
      (item) => item.model_id === modelId,
    );
    if (allowed) return allowed;
    for (const provider of connectedUserProviders) {
      for (const model of modelsByProvider[provider.provider_id] ?? []) {
        if (model.model_id === modelId) {
          return {
            model_id: model.model_id,
            model_key: model.model_key,
            display_name: model.display_name || model.model_key,
            provider_key: provider.provider_key,
          };
        }
      }
    }
    return {
      model_id: modelId,
      model_key: "",
      display_name: modelId,
      provider_key: "",
    };
  };
  const selectedModel = findSelectedModel(card.fixed_model_id);

  const handleModeSelect = (mode: InferenceMode) => {
    if (disabled) return;
    onChange({ mode });
  };

  const handleModelSelect = (modelId: string) => {
    if (disabled) return;
    onChange({ mode: "fixed", fixed_model_id: modelId });
  };

  return (
    <div className="space-y-3">
      <Label>Inference mode</Label>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {MODES.map((item) => {
          const selected = card.mode === item.value;
          return (
            <div
              key={item.value}
              role="button"
              tabIndex={disabled ? -1 : 0}
              onClick={() => handleModeSelect(item.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  handleModeSelect(item.value);
                }
              }}
              className={cn(
                "flex flex-col gap-1 rounded-sm border border-border p-4 transition-colors",
                disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer",
                selected && "border-primary bg-primary/5",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">{item.title}</p>
              </div>
              <p className="text-sm text-muted-foreground">{item.description}</p>

              {item.value === "fixed" && selected && (
                <div
                  className="mt-3 flex items-center gap-2"
                  onClick={(event) => event.stopPropagation()}
                  onKeyDown={(event) => event.stopPropagation()}
                >
                  <ModelPicker
                    models={allowedModelOptions}
                    selected={selectedModel}
                    disabled={disabled}
                    onSelect={handleModelSelect}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

type CardTokenLimitProps = {
  card: CardDetails;
  initialCard: CardDetails;
  onChange: (changes: Partial<CardDetails>) => void;
  disabled: boolean;
};

export function CardTokenLimit({
  card,
  initialCard,
  onChange,
  disabled,
}: CardTokenLimitProps) {
  const handleToggle = (checked: boolean) => {
    if (disabled) return;
    if (checked) {
      onChange({
        token_limit: initialCard.token_limit ?? NEW_CARD_DEFAULTS.token_limit,
        token_limit_window:
          initialCard.token_limit_window ?? NEW_CARD_DEFAULTS.token_limit_window,
      });
    } else {
      onChange({
        token_limit: null,
        token_limit_window: null,
      });
    }
  };

  const handleLimitChange = (raw: string) => {
    if (disabled) return;
    const digits = raw.replace(/\D/g, "");
    onChange({
      token_limit: digits === "" ? 0 : Math.max(0, Number(digits)),
    });
  };

  const handleWindowChange = (value: string | null) => {
    if (disabled) return;
    if (value === "day" || value === "month") {
      onChange({ token_limit_window: value });
    } else if (value === "forever") {
      onChange({ token_limit_window: null });
    }
  };

  return (
    <Field className="w-full">
      <div className="flex gap-3 w-full items-start">
        <div className="space-y-4 flex-1">
          <div className="flex items-center gap-3 md:flex-row flex-col justify-between md:text-right text-center">
            <div className="flex gap-3 items-center">
              <FieldLabel htmlFor="token-limit">Token Limit</FieldLabel>
              <Switch
                checked={card.token_limit !== null}
                onCheckedChange={handleToggle}
                disabled={disabled}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {card.token_limit === null
                ? "No token limit on this card"
                : card.token_limit_window
                  ? `Limit is ${formatNumber(card.token_limit)} tokens per ${card.token_limit_window}`
                  : `Limit is ${formatNumber(card.token_limit)} tokens forever`}
            </p>
          </div>
          {card.token_limit !== null && (
            <div className="flex items-center">
              <Input
                id="token-limit"
                type="text"
                inputMode="numeric"
                placeholder="token limit"
                value={card.token_limit}
                disabled={disabled}
                onChange={(event) => handleLimitChange(event.target.value)}
                className="w-full md:w-fit rounded-r-[0px]"
              />
              <Select
                items={windowItems}
                value={card.token_limit_window ?? "forever"}
                disabled={disabled}
                onValueChange={handleWindowChange}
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
  );
}

type CardAllowedProvidersProps = {
  card: CardDetails;
  onChange: (changes: Partial<CardDetails>) => void;
  disabled: boolean;
  connectedUserProviders: UserProviderDetails[];
  catalogue: ProviderInfo[];
  logs?: UsageLog[];
};

export function CardAllowedProviders({
  card,
  onChange,
  disabled,
  connectedUserProviders,
  catalogue,
  logs,
}: CardAllowedProvidersProps) {
  const handleToggle = (provider: UserProviderDetails, checked: boolean) => {
    if (disabled) return;
    const current = card.allowed_provider_ids;
    const next = checked
      ? current.includes(provider.provider_id)
        ? current
        : [...current, provider.provider_id]
      : current.filter((id) => id !== provider.provider_id);
    onChange({ allowed_provider_ids: next });
  };

  return (
    <div className="space-y-3">
      <Label>Allowed providers</Label>
      <ConnectedProviders
        providers={connectedUserProviders}
        catalogue={catalogue}
        logs={logs}
        switchLabel="Allowed"
        isEnabled={(provider) =>
          card.allowed_provider_ids.includes(provider.provider_id)
        }
        onToggle={handleToggle}
        switchDisabled={disabled}
      />
    </div>
  );
}
