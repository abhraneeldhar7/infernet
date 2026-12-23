import { cache } from "react";
import { notFound } from "next/navigation";

import UsageView from "@/components/dashboard/usage/usage-view";
import type { Model, User } from "@/lib/schema";
import { cardService } from "@/lib/services/card";
import { modelService } from "@/lib/services/model";
import { providerService } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import { userService } from "@/lib/services/user";
import { workspaceService } from "@/lib/services/workspace";
import {
  DEFAULT_USAGE_RANGE,
  usageRangeDates,
  type UsageRangePreset,
  type UsageRangeSelection,
} from "@/lib/usage/range";

type UsageSearchParams = {
  range?: string;
  from?: string;
  to?: string;
  card?: string;
  provider?: string;
  model?: string;
  log?: string;
};

const getActiveWorkspace = cache(() => workspaceService.active());
const getCards = cache((workspaceId: string) => cardService.list(workspaceId));
const getProviders = cache((workspaceId: string) => providerService.list(workspaceId));
const getCatalogue = cache(() => providerService.catalogue());
const getUsageLogs = cache((workspaceId: string, from: string, to: string) =>
  usageService.logs({ workspaceId, from, to }),
);
const getOwner = cache((userId: string) => userService.getById(userId).catch(() => null));
const getModel = cache((providerKey: string, modelId: string) =>
  modelService.get(providerKey, modelId).catch(() => null),
);

function parseDate(value?: string): Date | null {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseRange(params: UsageSearchParams): UsageRangeSelection {
  if (params.range === "custom") {
    const from = parseDate(params.from);
    const to = parseDate(params.to);
    if (from && to && from <= to) return { kind: "custom", from, to };
    return DEFAULT_USAGE_RANGE;
  }
  const presets: UsageRangePreset[] = ["1h", "today", "7d", "month"];
  if (params.range && presets.includes(params.range as UsageRangePreset)) {
    return { kind: "preset", range: params.range as UsageRangePreset };
  }
  return DEFAULT_USAGE_RANGE;
}

function parseSelection(value: string | undefined, valid: Set<string>): string[] {
  if (!value) return [];
  return value.split(",").filter((id) => valid.has(id));
}

export default async function UsagePage({
  searchParams,
}: {
  searchParams: Promise<UsageSearchParams>;
}) {
  const { active: activeWorkspace } = await getActiveWorkspace();
  if (!activeWorkspace) {
    notFound();
  }

  const params = await searchParams;
  const range = parseRange(params);
  const { from, to } = usageRangeDates(range);
  const [cards, providers, catalogue, logs] = await Promise.all([
    getCards(activeWorkspace.workspace_id),
    getProviders(activeWorkspace.workspace_id),
    getCatalogue(),
    getUsageLogs(activeWorkspace.workspace_id, from, to),
  ]);

  const ownerIds = [...new Set(providers.map((provider) => provider.owner_id))];
  const ownerEntries = await Promise.all(
    ownerIds.map(async (ownerId) => [ownerId, await getOwner(ownerId)] as const),
  );
  const owners = Object.fromEntries(ownerEntries) as Record<string, User | null>;

  const providerById = new Map(providers.map((provider) => [provider.provider_id, provider]));
  const combos = new Map<string, { providerKey: string; modelId: string }>();
  for (const card of cards) {
    for (const entry of card.inference) {
      const provider = providerById.get(entry.provider_id);
      if (!provider) continue;
      combos.set(`${entry.provider_id}|${entry.model_id}`, {
        providerKey: provider.provider_key,
        modelId: entry.model_id,
      });
    }
  }
  const modelEntries = await Promise.all(
    [...combos].map(
      async ([key, combo]) => [key, await getModel(combo.providerKey, combo.modelId)] as const,
    ),
  );
  const models = Object.fromEntries(modelEntries) as Record<string, Model | null>;

  const cardIds = new Set(cards.map((card) => card.card_id));
  const providerIds = new Set(providers.map((provider) => provider.provider_id));
  const modelIds = new Set(logs.map((log) => log.model_id));

  const initialCards = parseSelection(params.card, cardIds);
  let initialProviders = parseSelection(params.provider, providerIds);
  let initialModels = parseSelection(params.model, modelIds);
  if (initialCards.length) {
    initialProviders = [];
    initialModels = [];
  } else if (initialProviders.length) {
    initialModels = [];
  }

  const initialOpenedId =
    params.log && logs.some((log) => log.usage_id === params.log) ? params.log : null;

  return (
    <UsageView
      activeWorkspaceId={activeWorkspace.workspace_id}
      initialLogs={logs}
      initialRange={range}
      initialCards={initialCards}
      initialProviders={initialProviders}
      initialModels={initialModels}
      initialOpenedId={initialOpenedId}
      cards={cards}
      providers={providers}
      catalogue={catalogue}
      owners={owners}
      models={models}
    />
  );
}
