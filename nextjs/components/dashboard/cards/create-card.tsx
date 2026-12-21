"use client";

import { useEffect, useState } from "react";

import { cardService } from "@/lib/services/card";
import { providerService, type ProviderInfo } from "@/lib/services/provider";
import type { Model, TokenLimitWindow, User, UserProvider, Workspace } from "@/lib/schema";
import type { CardWithNames } from "@/lib/services/card";
import { buildPreviewCard, NEW_CARD_DEFAULTS } from "@/lib/defaults/card";
import { cn, copyToClipboard, formatNumber } from "@/lib/utils";
import AccessCard from "@/components/access-card/access-card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CheckIcon, CopyIcon, KeySquareIcon } from "lucide-react";

type CreateCardProps = {
  activeWorkspace: Workspace;
  user: User;
  catalogue: ProviderInfo[];
  connectedUserProviders: UserProvider[];
  onComplete: (card: CardWithNames) => void;
};

export default function CreateCard({
  activeWorkspace,
  user,
  catalogue,
  connectedUserProviders,
  onComplete,
}: CreateCardProps) {
  const [cardName, setCardName] = useState(NEW_CARD_DEFAULTS.name);
  const [selectedProvider, setSelectedProvider] = useState<UserProvider | null>(
    connectedUserProviders[0] ?? null,
  );
  const [selectedModel, setSelectedModel] = useState<Model | null>(null);
  const [providerModels, setProviderModels] = useState<Model[] | null>(null);
  const [tokenLimit, setTokenLimit] = useState<number | null>(NEW_CARD_DEFAULTS.token_limit);
  const [tokenWindow, setTokenWindow] = useState<TokenLimitWindow | null>(NEW_CARD_DEFAULTS.token_limit_window);
  const [copied, setCopied] = useState(false);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [createdCard, setCreatedCard] = useState<CardWithNames | null>(null);

  useEffect(() => {
    if (!selectedProvider) {
      setProviderModels([]);
      setSelectedModel(null);
      return;
    }
    let cancelled = false;
    setProviderModels(null);
    setSelectedModel(null);

    void (async () => {
      try {
        const data = await providerService.models(selectedProvider.provider_id);
        if (cancelled) return;
        setProviderModels(data);
        const defaultModelId = catalogue.find(
          (item) => item.provider_data.key === selectedProvider.provider_key,
        )?.provider_data.default_model;
        setSelectedModel(data.find((model) => model.model_id === defaultModelId) ?? data[0] ?? null);
      } catch {
        if (!cancelled) {
          setProviderModels([]);
          setSelectedModel(null);
        }
      }
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProvider]);

  const previewCard = buildPreviewCard({
    activeWorkspace,
    user,
    provider: selectedProvider,
    name: cardName,
    modelId: selectedModel?.model_id ?? null,
    modelName: selectedModel?.display_name ?? null,
    tokenLimit,
    tokenWindow,
  });

  const providerItems = connectedUserProviders.map((provider) => ({
    value: provider.provider_id,
    label: provider.name,
  }));
  const modelItems = (providerModels ?? []).map((model) => ({
    value: model.model_id,
    label: model.display_name,
  }));
  const windowItems = [
    { value: "day", label: "Day" },
    { value: "month", label: "Month" },
    { value: "forever", label: "Forever" },
  ];

  return (
    <div>
      <div className="fadeInUp w-full" style={{ animationDelay: "100ms" }}>
        <AccessCard card={previewCard} />
      </div>

      <FieldGroup className="mt-5">
        <Field className="fadeInUp" style={{ animationDelay: "200ms" }}>
          <FieldLabel htmlFor="card-name">Card name</FieldLabel>
          <Input
            id="card-name"
            placeholder="name of your app"
            value={cardName}
            onChange={(event) => setCardName(event.target.value)}
          />
        </Field>
        <Field className="fadeInUp w-full" style={{ animationDelay: "300ms" }}>
          <div className="flex gap-3 w-full">
            <div className="space-y-1.5 flex-1">
              <FieldLabel htmlFor="provider-select">Provider</FieldLabel>
              <Combobox
                items={providerItems}
                value={providerItems.find((item) => item.value === selectedProvider?.provider_id) ?? null}
                onValueChange={(value) =>
                  setSelectedProvider(
                    connectedUserProviders.find((provider) => provider.provider_id === value?.value) ?? null,
                  )
                }
                isItemEqualToValue={(item, value) => item.value === value.value}
              >
                <ComboboxInput id="provider-select" placeholder="Select provider" className="w-full" />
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
              <FieldLabel htmlFor="model-select">Model</FieldLabel>
              {providerModels === null ? (
                <Skeleton className="h-[33px] w-full" />
              ) : (
                <Combobox
                  items={modelItems}
                  value={modelItems.find((item) => item.value === selectedModel?.model_id) ?? null}
                  onValueChange={(value) =>
                    setSelectedModel(providerModels.find((model) => model.model_id === value?.value) ?? null)
                  }
                  isItemEqualToValue={(item, value) => item.value === value.value}
                  disabled={!selectedProvider}
                >
                  <ComboboxInput id="model-select" placeholder="Select model" className="w-full" disabled={!selectedProvider} />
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
              )}
            </div>
          </div>
        </Field>
        <Field className="fadeInUp w-full" style={{ animationDelay: "400ms" }}>
          <div className="flex gap-3 w-full">
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2">
                <FieldLabel htmlFor="token-limit">Token Limit</FieldLabel>
                <Switch
                  checked={tokenLimit !== null}
                  onCheckedChange={(checked) =>
                    setTokenLimit(checked ? NEW_CARD_DEFAULTS.token_limit : null)
                  }
                />
              </div>
              {tokenLimit !== null && (
                <Input
                  id="token-limit"
                  type="text"
                  inputMode="numeric"
                  placeholder="token limit"
                  value={tokenLimit}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, "");
                    setTokenLimit(digits === "" ? 0 : Math.max(0, Number(digits)));
                  }}
                  className="h-8.5"
                />
              )}
            </div>
            {tokenLimit !== null && (
              <div className="space-y-1.5 flex-1">
                <FieldLabel htmlFor="limit-window-select">Limit window</FieldLabel>
                <Select
                  items={windowItems}
                  value={tokenWindow ?? "forever"}
                  onValueChange={(value) => {
                    if (value === "day" || value === "month") {
                      setTokenWindow(value);
                    } else if (value === "forever") {
                      setTokenWindow(null);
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
          <p className={cn("text-sm text-foreground/80 text-center", tokenLimit === null && "text-left")}>
            {tokenLimit === null
              ? "No token limit on this card"
              : tokenWindow
                ? `Limit is ${formatNumber(tokenLimit)} tokens per ${tokenWindow}`
                : `Limit is ${formatNumber(tokenLimit)} tokens forever`}
          </p>

        </Field>

      </FieldGroup>

      <Dialog open={apiKey !== null} onOpenChange={() => { }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Save your key</DialogTitle>
            <DialogDescription>This key will power any app that supports infernet.</DialogDescription>
          </DialogHeader>

          <div className="mt-3 flex gap-2">
            <div className="relative flex-1">
              <Input
                type="password"
                value={apiKey ?? ""}
                onChange={() => { }}
                className="w-full bg-background pl-9"
              />
              <div className="absolute top-0 left-0 h-full z-2 p-2.5 flex items-center justify-center text-muted-foreground">
                <KeySquareIcon size={18} />
              </div>
            </div>
            <Button
              className="w-25"
              onClick={async () => {
                if (!apiKey) return;
                setCopied(await copyToClipboard(apiKey));
              }}
            >
              {copied ? (
                <>Copied <CheckIcon /></>
              ) : (
                <>Copy <CopyIcon /></>
              )}
            </Button>
          </div>
          <DialogFooter grid={false}>
            <Button
              className="w-full bg-background"
              variant="secondary"
              loading={finishing}
              disabled={finishing}
              onClick={async () => {
                if (finishing) return;
                setFinishing(true);
                try {
                  if (!createdCard) return;
                  await onComplete(createdCard);
                } catch {
                  setApiKey(null);
                  setFinishing(false);
                }
              }}
            >
              I have copied the key
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Button
        disabled={!selectedProvider || loading || !selectedModel}
        className="w-full mt-4"
        size="lg"
        loading={loading}
        onClick={async () => {
          if (loading || !selectedProvider) return;
          setLoading(true);
          try {
            const res = await cardService.create(activeWorkspace.workspace_id, {
              provider_id: selectedProvider.provider_id,
              name: cardName,
              model_id: selectedModel?.model_id ?? null,
              owner_id: user.user_id,
              token_limit: tokenLimit,
              token_limit_window: tokenLimit === null ? null : tokenWindow,
            });
            setApiKey(res.api_key);
            const createdCard: CardWithNames = {
              ...res.card,
              owner_name: user.name,
              provider_name: selectedProvider?.name ?? "",
              model_name: selectedModel?.display_name ?? null,
              used_tokens: 0,
            };
            setCreatedCard(createdCard);
          } catch {
            // error shown by screen component
          } finally {
            setLoading(false);
          }
        }}
      >
        Continue
      </Button>
    </div>
  );
}
