"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

import AccessCard from "@/components/cards/access-card";
import {
  CardAllowedProviders,
  CardModeSelector,
  CardTokenLimit,
} from "@/components/cards/card-options";
import StatCard from "@/components/shared/stat-card";
import { useDashboard } from "@/components/context/dashboard-provider";
import SaveDetailsPopup from "@/components/shared/save-details-popup";
import { Label } from "@/components/ui/label";
import { StatusPill } from "@/components/ui/status-pill";
import { Switch } from "@/components/ui/switch";
import { UserAvatar } from "@/components/ui/user-avatar";
import type { Model } from "@/lib/entity";
import { getErrorMessage } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { cardService, type CardDetails } from "@/lib/services/card";
import { providerService, type ProviderInfo } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import type { UsageLogDetails } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";
import { resolveUsageLogs } from "@/lib/usage/resolve";
import { formatNumber, timeAgo } from "@/lib/utils";
import ScreenTitle from "@/components/shared/screen-title";
import ScrollToTop from "@/components/shared/scrollToTop";
import CardLoading from "./loading";

export default function CardPage() {
  const params = useParams();
  const cardId = typeof params.cardId === "string" ? params.cardId : "";
  const {
    activeWorkspace,
    currentUser,
    cards,
    models,
    connectedProviders,
    members,
    cardsLoading,
    connectedProvidersLoading,
    getCardById,
    getConnectedProviders,
    getMembers,
    getModelById,
    getUserById,
    upsertCard,
  } = useDashboard();
  const card = cards.items.find((item) => item.card_id === cardId) ?? null;
  const initialCardDetails = card ? (card as CardDetails) : null;
  const connectedUserProviders = connectedProviders.items;

  const [catalogue, setCatalogue] = useState<ProviderInfo[] | null>(null);
  const [modelsByProvider, setModelsByProvider] = useState<Record<string, Model[]>>({});
  const [initialLogs, setInitialLogs] = useState<UsageLogDetails[]>([]);

  const [cardDetails, setCardDetails] = useState<CardDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);

  useEffect(() => {
    if (!cardId || !activeWorkspace) return;
    let active = true;
    const load = async () => {
      const workspaceId = activeWorkspace.workspace_id;
      const timeRange = usageRangeDates(DEFAULT_USAGE_RANGE);

      const [cardData, providersData, catalogueData, membersData] = await Promise.all([
        getCardById(cardId),
        getConnectedProviders(),
        providerService.catalogue(),
        getMembers(workspaceId),
      ]);
      if (!active) return;
      setCatalogue(catalogueData);

      const [modelEntries, logsRes] = await Promise.all([
        Promise.all(
          providersData.map(async (provider) => [
            provider.provider_id,
            await providerService.models(provider.provider_key).catch(() => []),
          ] as const),
        ),
        usageService
          .logs({
            workspaceId,
            cardIds: [cardId],
            ...timeRange,
            limit: 1000,
          })
          .catch(() => ({ items: [] as UsageLogDetails[], total: 0 })),
        Promise.all(
          cardData.fixed_model_ids.map((modelId) =>
            getModelById(modelId).catch(() => null),
          ),
        ),
      ]);
      if (!active) return;
      const resolvedLogs = await resolveUsageLogs(logsRes.items, {
        cards: [cardData],
        providers: providersData,
        members: membersData,
        getModelById,
      });
      if (!active) return;
      setModelsByProvider(Object.fromEntries(modelEntries));
      setInitialLogs(resolvedLogs);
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
    connectedProvidersLoading ||
    catalogue === null ||
    members.lastFetched === null ||
    !cardDetails ||
    !initialCardDetails
  ) {
    return (
      <>
        <ScrollToTop />
        <CardLoading />
      </>
    );
  }

  const latestLog = initialLogs.reduce<UsageLogDetails | null>((latest, log) => {
    if (!latest) return log;
    return new Date(log.created_at).getTime() > new Date(latest.created_at).getTime()
      ? log
      : latest;
  }, null);
  const tokensToday = initialLogs.reduce((sum, log) => sum + log.total_tokens, 0);
  const requestsToday = initialLogs.reduce(
    (sum, log) => sum + (log.request_count || 1),
    0,
  );
  const usdToday = initialLogs.reduce((sum, log) => sum + log.cost_usd, 0);
  const errorsToday = initialLogs.filter((log) => log.status === "error").length;

  const owner = getUserById(cardDetails.owner_id);
  const modelName =
    cardDetails.fixed_model_ids.length > 0
      ? cardDetails.fixed_model_ids
          .map(
            (modelId) =>
              models.items.find((model) => model.model_id === modelId)?.display_name ??
              modelId,
          )
          .join(", ")
      : null;
  const role =
    members.items.find((member) => member.user.user_id === currentUser?.user.user_id)
      ?.role ?? null;
  const canEditCard = can(role, "edit-card");
  const hasChanges =
    cardDetails.status !== initialCardDetails.status ||
    cardDetails.mode !== initialCardDetails.mode ||
    cardDetails.fixed_model_ids.length !== initialCardDetails.fixed_model_ids.length ||
    cardDetails.fixed_model_ids.some(
      (id, index) => id !== initialCardDetails.fixed_model_ids[index],
    ) ||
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

  const handleStatusChange = (checked: boolean) => {
    if (!canEditCard) return;
    updateCardDetails({ status: checked ? "active" : "paused" });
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
    } catch (caught) {
      setError(getErrorMessage(caught, "Failed to update card"));
    } finally {
      setSaveLoading(false);
    }
  };

  return (
    <div className="content-max mx-auto space-y-10 md:pt-5">
      <div className="flex md:flex-row flex-col md:justify-between gap-10">
        <div className="flex flex-col gap-4 md:max-w-[400px] w-full">
          <ScreenTitle title={cardDetails.name} description="Access cards connects your apps with your providers" />
          
          <div className="flex items-center gap-4 justify-between mt-4">
            <p className="text-sm">Card owner</p>
            {owner && (
              <div className="flex items-center gap-2">
                <UserAvatar user={owner} size="sm" />
                <span className="text-sm">{owner.name}</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-4 justify-between">
            <p className="text-sm">Last used</p>
            <p className="text-sm text-muted-foreground">
              {latestLog ? `Last used ${timeAgo(latestLog.created_at)}` : "Never used"}
            </p>
          </div>
          <div className="flex items-center gap-4 justify-between">
            <p className="text-sm">Status</p>
            <div className="flex items-center gap-4">
              <StatusPill tone={cardDetails.status === "active" ? "success" : "foreground"}>
                {cardDetails.status === "active" ? "Active" : "Paused"}
              </StatusPill>
              <Switch
                checked={cardDetails.status === "active"}
                onCheckedChange={handleStatusChange}
                disabled={!canEditCard}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-5 md:max-w-[400px] w-full">
          <AccessCard
            card={{ ...cardDetails, model_name: modelName, used_tokens: tokensToday }}
            className="w-full"
          />
        </div>
      </div>

      <div className="space-y-3">
        <Label>Today's usage</Label>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard label="Tokens" value={formatNumber(tokensToday)} />
          <StatCard
            label="USD"
            value={usdToday.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          />
          <StatCard label="Requests" value={formatNumber(requestsToday)} />
          <StatCard label="Errors" value={formatNumber(errorsToday)} />
        </div>
      </div>

      <CardModeSelector
        card={cardDetails}
        onChange={updateCardDetails}
        disabled={!canEditCard}
        connectedUserProviders={connectedUserProviders}
        modelsByProvider={modelsByProvider}
      />

      <div className="w-fit">
        <CardTokenLimit
          card={cardDetails}
          initialCard={initialCardDetails}
          onChange={updateCardDetails}
          disabled={!canEditCard}
        />
      </div>

      <CardAllowedProviders
        card={cardDetails}
        onChange={updateCardDetails}
        disabled={!canEditCard}
        connectedUserProviders={connectedUserProviders}
        catalogue={catalogue}
        modelsByProvider={modelsByProvider}
        logs={initialLogs}
      />

      <SaveDetailsPopup
        visible={hasChanges}
        saveLoading={saveLoading}
        onCancel={handleReset}
        onSave={() => void handleSave()}
      />

      {error && <p className="text-sm text-[red]">{error}</p>}
    </div>
  );
}
