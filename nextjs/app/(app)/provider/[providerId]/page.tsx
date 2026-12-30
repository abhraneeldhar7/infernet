"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { format } from "date-fns";
import { toast } from "sonner";

import CardsSection from "@/components/cards/cards-section";
import UsageOverview from "@/components/usage/usage-overview";
import ScreenTitle from "@/components/shared/screen-title";
import { useDashboard } from "@/components/context/dashboard-provider";
import { ProviderLogo } from "@/components/ui/provider-logo";
import { Switch } from "@/components/ui/switch";
import { UserAvatar } from "@/components/ui/user-avatar";
import type { ProviderStatus, UsageLog } from "@/lib/entity";
import { getErrorMessage } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { providerService } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE, usageRangeDates } from "@/lib/usage/range";
import ScrollToTop from "@/components/shared/scrollToTop";
import ProviderLoading from "./loading";

export default function ProviderPage() {
  const params = useParams();
  const providerId = typeof params.providerId === "string" ? params.providerId : "";
  const {
    activeWorkspace,
    currentUser,
    cards,
    connectedProviders,
    members,
    cardsLoading,
    connectedProvidersLoading,
    getProviderById,
    getCardsForProvider,
    getMembers,
    getUserById,
    upsertProvider,
  } = useDashboard();
  const [initialLogs, setInitialLogs] = useState<UsageLog[]>([]);
  const [statusPending, setStatusPending] = useState(false);

  useEffect(() => {
    if (!providerId || !activeWorkspace) return;
    let active = true;
    const load = async () => {
      const workspaceId = activeWorkspace.workspace_id;
      const timeRange = usageRangeDates(DEFAULT_USAGE_RANGE);

      await Promise.all([
        getProviderById(providerId),
        getCardsForProvider(providerId),
        getMembers(workspaceId),
      ]);
      if (!active) return;

      const logsRes = await usageService.logs({
        workspaceId,
        providerIds: [providerId],
        ...timeRange,
        limit: 1000,
      });
      if (!active) return;
      setInitialLogs(logsRes.items);
    };
    load();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [providerId, activeWorkspace]);

  const provider =
    connectedProviders.items.find((item) => item.provider_id === providerId) ?? null;
  const providerCards = cards.items.filter((card) =>
    card.allowed_provider_ids.includes(providerId),
  );

  if (
    !providerId ||
    !activeWorkspace ||
    connectedProvidersLoading ||
    cardsLoading ||
    !provider ||
    cards.lastFetched === null ||
    members.lastFetched === null
  ) {
    return (
      <>
        <ScrollToTop />
        <ProviderLoading />
      </>
    );
  }

  const providerDetails = provider;
  const owner = getUserById(providerDetails.owner_id);
  const role =
    members.items.find((member) => member.user.user_id === currentUser?.user.user_id)
      ?.role ?? null;
  const canEditProvider = can(role, "edit-provider");

  const handleStatusChange = async (checked: boolean) => {
    if (statusPending || !canEditProvider) return;
    const next: ProviderStatus = checked ? "enabled" : "disabled";
    setStatusPending(true);
    try {
      const updated = await providerService.update(providerDetails.provider_id, {
        status: next,
      });
      upsertProvider(updated);
      toast.info(next === "enabled" ? "Provider enabled" : "Provider disabled");
    } catch (caught) {
      toast.error(getErrorMessage(caught, "Failed to update provider"));
    } finally {
      setStatusPending(false);
    }
  };

  return (
    <div className="content-max mx-auto space-y-10 pt-10 pb-20">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <ProviderLogo providerKey={providerDetails.provider_key} size="lg" />
          <ScreenTitle title={providerDetails.name} />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">
            {providerDetails.status === "enabled" ? "Enabled" : "Disabled"}
          </span>
          <Switch
            checked={providerDetails.status === "enabled"}
            onCheckedChange={(checked) => void handleStatusChange(checked)}
            disabled={!canEditProvider || statusPending}
          />
        </div>
      </div>

      <div className="space-y-5">
        <div className="flex md:flex-row flex-col">
          <div className="flex-1">
            <p className="font-medium">Owner</p>
            <p className="text-muted-foreground">Who connected this provider account.</p>
          </div>
          <div className="flex items-center gap-2">
            <UserAvatar user={owner} size="sm" />
            <span>{owner?.name ?? "Unknown"}</span>
          </div>
        </div>

        <div className="border-t w-full" />

        <div className="flex md:flex-row flex-col">
          <div className="flex-1">
            <p className="font-medium">Connected at</p>
            <p className="text-muted-foreground">When this provider account was connected.</p>
          </div>
          <span className="text-muted-foreground">
            {format(new Date(providerDetails.created_at), "MMM d, yyyy")}
          </span>
        </div>
      </div>

      <div>
        <UsageOverview
          workspaceId={activeWorkspace.workspace_id}
          initialLogs={initialLogs}
          providerId={providerDetails.provider_id}
        />
      </div>

      <CardsSection label="Connected Cards" cards={providerCards} />
    </div>
  );
}
