"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  completeOnboardingAction,
  createCardAction,
  loadProviderModelsAction,
} from "@/features/onboarding/actions";
import type { Model, TokenLimitWindow, User, UserProvider, Workspace } from "@/lib/schema";
import { buildPreviewCard, NEW_CARD_DEFAULTS } from "@/lib/card-defaults";
import { getErrorMessage } from "@/lib/errors";
import type { ProviderInfo } from "@/lib/services/provider";
import { copyToClipboard } from "@/lib/utils";
import AccessCard from "@/components/access-card/access-card";
import { Field, FieldGroup, FieldLabel } from "../ui/field";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "../ui/select";
import { Skeleton } from "../ui/skeleton";
import { Switch } from "../ui/switch";
import { ScrollArea } from "../ui/scroll-area";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { CheckIcon, CopyIcon, KeySquareIcon } from "lucide-react";

type CreateCardProps = {
  workspace: Workspace;
  user: User;
  userProviders: UserProvider[];
  providersCatalog: ProviderInfo[];
  redirectUrl: string;
};

export default function CreateCard({
  workspace,
  user,
  userProviders,
  providersCatalog,
  redirectUrl,
}: CreateCardProps) {
  const router = useRouter();
  const { getToken } = useAuth();
  const connectedProviders = userProviders.filter(
    (provider) => provider.encrypted_key !== null,
  );
  const initialProvider = connectedProviders[0];
  const initialCatalog = providersCatalog.find(
    (entry) => entry.provider_data.key === initialProvider?.provider_key,
  );

  const [cardName, setCardName] = useState(NEW_CARD_DEFAULTS.name);
  const [providerId, setProviderId] = useState(initialProvider?.provider_id ?? "");
  const [modelId, setModelId] = useState<string | null>(
    initialCatalog?.provider_data.default_model ?? null,
  );
  const [models, setModels] = useState<Model[]>([]);
  const [modelsLoading, setModelsLoading] = useState(Boolean(providerId));
  const [tokenLimit, setTokenLimit] = useState<number | null>(NEW_CARD_DEFAULTS.token_limit);
  const [lastTokenLimit, setLastTokenLimit] = useState<number>(NEW_CARD_DEFAULTS.token_limit);
  const [tokenWindow, setTokenWindow] = useState<TokenLimitWindow>(
    NEW_CARD_DEFAULTS.token_limit_window,
  );
  const [creating, setCreating] = useState(false);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    if (!providerId) return;
    let cancelled = false;

    const load = async () => {
      try {
        const result = await loadProviderModelsAction(providerId);
        if (!cancelled) {
          setModels(result.ok ? result.data : []);
        }
      } catch {
        if (!cancelled) {
          setModels([]);
        }
      } finally {
        if (!cancelled) {
          setModelsLoading(false);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [providerId]);

  const handleProviderChange = (nextProviderId: string | null) => {
    if (!nextProviderId || nextProviderId === providerId) return;
    setProviderId(nextProviderId);
    setModelId(null);
    setModels([]);
    setModelsLoading(true);
  };

  const handleTokenLimitToggle = (checked: boolean) => {
    if (checked) {
      setTokenLimit(lastTokenLimit);
      return;
    }
    if (tokenLimit !== null) {
      setLastTokenLimit(tokenLimit);
    }
    setTokenLimit(null);
  };

  const handleContinue = async () => {
    if (creating || !providerId) return;
    setCreating(true);
    try {
      const result = await createCardAction({
        provider_id: providerId,
        name: cardName,
        model_id: modelId,
        token_limit: tokenLimit,
        token_limit_window: tokenLimit === null ? null : tokenWindow,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setCopied(false);
      setApiKey(result.data.api_key);
    } catch (caught) {
      toast.error(getErrorMessage(caught, "Failed to create card"));
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async () => {
    if (!apiKey) return;
    setCopied(await copyToClipboard(apiKey));
  };

  const handleFinish = async () => {
    if (finishing) return;
    setFinishing(true);
    try {
      const result = await completeOnboardingAction();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      await getToken({ skipCache: true });
      router.push(redirectUrl);
    } catch (caught) {
      toast.error(getErrorMessage(caught, "Failed to complete onboarding"));
    } finally {
      setFinishing(false);
    }
  };

  const selectedProvider = connectedProviders.find(
    (provider) => provider.provider_id === providerId,
  ) ?? null;
  const selectedModel = models.find((model) => model.model_id === modelId) ?? null;
  const previewCard = buildPreviewCard({
    workspace,
    user,
    provider: selectedProvider,
    name: cardName,
    modelId,
    modelName: selectedModel?.display_name ?? null,
    tokenLimit,
    tokenWindow,
  });

  const providerItems = connectedProviders.map((provider) => ({
    value: provider.provider_id,
    label: provider.name,
  }));
  const modelItems = models.map((model) => ({
    value: model.model_id,
    label: model.display_name,
  }));
  const windowItems = [
    { value: "day", label: "Day" },
    { value: "month", label: "Month" },
  ];

  return (
    <div className="w-full flex flex-col gap-5 relative overflow-hidden">
      <div className="space-y-2">
        <h1 className="text-xl fadeInUp leading-none">
          Create your access card
        </h1>
        <p className="text-sm text-foreground/80">
          Connect a provider and start using inference. Your card will have a default model
          from the selected provider.
        </p>
      </div>

      <div className="fadeInUp w-full" style={{ animationDelay: "100ms" }}>
        <AccessCard card={previewCard} usage={{ usedTokens: 0 }} />
      </div>

      <FieldGroup className="mt-2">
        <Field className="fadeInUp" style={{ animationDelay: "200ms" }}>
          <FieldLabel htmlFor="card-name">Card name</FieldLabel>
          <Input
            id="card-name"
            placeholder="name of your app"
            value={cardName}
            onChange={(event) => setCardName(event.target.value)}
          />
        </Field>
        <Field className="fadeInUp w-full md:w-[80%]" style={{ animationDelay: "300ms" }}>
          <div className="flex gap-3 w-full">
            <div className="space-y-1.5 flex-1">
              <FieldLabel htmlFor="provider-select">Provider</FieldLabel>
              <Select
                items={providerItems}
                value={providerId}
                onValueChange={handleProviderChange}
              >
                <SelectTrigger id="provider-select" className="w-full">
                  <SelectValue placeholder="Select provider" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Providers</SelectLabel>
                    {providerItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 flex-1">
              <FieldLabel htmlFor="model-select">Model</FieldLabel>
              {modelsLoading ? (
                <Skeleton className="h-7 w-full" />
              ) : (
                <Select
                  items={modelItems}
                  value={modelId}
                  onValueChange={(value) => setModelId(value)}
                  disabled={!providerId}
                >
                  <SelectTrigger id="model-select" className="w-full truncate">
                    <SelectValue placeholder="Select model" className="truncate" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>Models</SelectLabel>
                      <ScrollArea className="h-60">
                        {modelItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </ScrollArea>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
        </Field>
        <Field className="fadeInUp w-full md:w-[80%]" style={{ animationDelay: "400ms" }}>
          <div className="flex gap-3 w-full">
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2">
                <FieldLabel htmlFor="token-limit">Token Limit</FieldLabel>
                <Switch
                  id="token-limit-switch"
                  checked={tokenLimit !== null}
                  onCheckedChange={handleTokenLimitToggle}
                />
              </div>
              {tokenLimit !== null && (
                <Input
                  id="token-limit"
                  type="number"
                  min={0}
                  placeholder="token limit"
                  value={tokenLimit}
                  onChange={(event) =>
                    setTokenLimit(event.target.value === "" ? 0 : Number(event.target.value))
                  }
                  className="h-8.5 md:h-8.5"
                />
              )}
            </div>
            {tokenLimit !== null && (
              <div className="space-y-1.5 flex-1">
                <FieldLabel htmlFor="limit-window-select">Limit window</FieldLabel>
                <Select
                  items={windowItems}
                  value={tokenWindow}
                  onValueChange={(value) => {
                    if (value === "day" || value === "month") {
                      setTokenWindow(value);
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
        </Field>
      </FieldGroup>

      <Dialog open={apiKey !== null} onOpenChange={() => {}}>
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
                onChange={() => {}}
                className="w-full bg-background pl-9"
              />
              <div className="absolute top-0 left-0 h-full z-2 p-2.5 flex items-center justify-center text-muted-foreground">
                <KeySquareIcon size={18} />
              </div>
            </div>
            <Button className="w-25" onClick={handleCopy}>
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
              onClick={handleFinish}
            >
              I have copied the key
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Button
        disabled={!providerId}
        className="w-full"
        size="lg"
        loading={creating}
        onClick={handleContinue}
      >
        Continue
      </Button>

    </div>
  );
}
