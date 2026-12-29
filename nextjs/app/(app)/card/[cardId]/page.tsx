"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

import AccessCard from "@/components/cards/access-card";
import {
  CardAllowedProviders,
  CardModeSelector,
  CardTokenLimit,
} from "@/components/cards/card-options";
import StatLineText from "@/components/shared/stat-line-text";
import UsageView from "@/components/usage/usage-view";
import { useDashboard } from "@/components/context/dashboard-provider";
import SaveDetailsPopup from "@/components/shared/save-details-popup";
import { StatusPill } from "@/components/ui/status-pill";
import { Switch } from "@/components/ui/switch";
import { UserAvatar } from "@/components/ui/user-avatar";
import type { Model } from "@/lib/entity";
import { getErrorMessage } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { cardService, type CardDetails } from "@/lib/services/card";
import { providerService } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import type { UsageLogDetails } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";
import { formatNumber, timeAgo } from "@/lib/utils";
import ScreenTitle from "@/components/shared/screen-title";
import CardLoading from "./loading";

export default function CardPage() {
  const params = useParams();
  const cardId = typeof params.cardId === "string" ? params.cardId : "";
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
    getModelCache,
    getModelsByIds,
    getUserById,
    resolveUsageLogs,
    upsertCard,
    isLoadingCard,
    isLoadingConnectedProviders,
    isLoadingAvailableProviders,
  } = useDashboard();
  const card = getCardCache(cardId);
  const initialCardDetails = card ? (card as CardDetails) : null;
  const connectedUserProviders = getConnectedProvidersCache() ?? [];
  const catalogue = getAvailableProvidersCache() ?? [];

  const [modelsByProvider, setModelsByProvider] = useState<Record<string, Model[]>>({});
  const [initialLogs, setInitialLogs] = useState<UsageLogDetails[]>([]);
  const [initialTotal, setInitialTotal] = useState(0);

  const [cardDetails, setCardDetails] = useState<CardDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);

  useEffect(() => {
    if (!cardId || !activeWorkspace) return;
    let active = true;
    const load = async () => {
      const workspaceId = activeWorkspace.workspace_id;
      const timeRange = usageRangeDates(DEFAULT_USAGE_RANGE);

      const [cardData] = await Promise.all([
        getCard(cardId),
        getConnectedProviders(),
        getAvailableProviders(),
        getMembersForWorkspace(workspaceId),
      ]);
      if (!active) return;

      const [modelEntries, logsRes] = await Promise.all([
        Promise.all(
          (getConnectedProvidersCache() ?? []).map(async (provider) => [
            provider.provider_id,
            await providerService.models(provider.provider_id).catch(() => []),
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
        getModelsByIds([cardData.fixed_model_id]),
      ]);
      if (!active) return;
      const resolvedLogs = await resolveUsageLogs(logsRes.items);
      if (!active) return;
      setModelsByProvider(Object.fromEntries(modelEntries));
      setInitialLogs(resolvedLogs);
      setInitialTotal(logsRes.total);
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
    isLoadingCard(cardId) ||
    isLoadingConnectedProviders ||
    isLoadingAvailableProviders ||
    !cardDetails ||
    !initialCardDetails
  ) {
    return <CardLoading />;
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

  const owner = getUserById(cardDetails.owner_id);
  const modelName = cardDetails.fixed_model_id
    ? getModelCache(cardDetails.fixed_model_id)?.display_name ?? null
    : null;
  const role = membership.find(
    (entry) => entry.workspaceId === cardDetails.workspace_id,
  )?.role;
  const canEditCard = can(role, "edit-card");
  const hasChanges =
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
      <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <ScreenTitle title={cardDetails.name} />
          {owner && (
            <div className="flex items-center gap-2">
              <UserAvatar user={owner} size="sm" />
              <span>{owner.name}</span>
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            {latestLog ? `Last used ${timeAgo(latestLog.created_at)}` : "Never used"}
          </p>
          <div className="flex items-center gap-2">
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

        <div className="flex flex-col gap-5">
          <AccessCard card={{ ...cardDetails, model_name: modelName }} className="w-full max-w-[400px]" />
          <div className="flex w-full max-w-[400px] flex-col gap-2">
            <StatLineText label="Tokens used today" value={formatNumber(tokensToday)} />
            <StatLineText label="Requests today" value={formatNumber(requestsToday)} />
          </div>
        </div>
      </div>

      <CardModeSelector
        card={cardDetails}
        onChange={updateCardDetails}
        disabled={!canEditCard}
        connectedUserProviders={connectedUserProviders}
        modelsByProvider={modelsByProvider}
      />

      <CardTokenLimit
        card={cardDetails}
        initialCard={initialCardDetails}
        onChange={updateCardDetails}
        disabled={!canEditCard}
      />

      <CardAllowedProviders
        card={cardDetails}
        onChange={updateCardDetails}
        disabled={!canEditCard}
        connectedUserProviders={connectedUserProviders}
        catalogue={catalogue}
        logs={initialLogs}
      />

      <UsageView initialLogs={initialLogs} initialTotal={initialTotal} />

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
