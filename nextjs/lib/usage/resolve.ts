import type { Model, UsageLog, User } from "@/lib/entity";
import { providerCatalog, type ProviderCatalogKey } from "@/lib/providers-catalog";
import type { CardSummary } from "@/lib/services/card";
import type { UserProviderDetails } from "@/lib/services/provider";
import type { UsageLogDetails } from "@/lib/services/usage";

type ResolveUsageLogsInput = {
  cards: CardSummary[];
  providers: UserProviderDetails[];
  members: { user: User }[];
  getModelById: (modelId: string) => Promise<Model>;
};

export async function resolveUsageLogs(
  logs: UsageLog[],
  input: ResolveUsageLogsInput,
): Promise<UsageLogDetails[]> {
  if (logs.length === 0) return [];

  const modelIds = [...new Set(logs.map((log) => log.model_id).filter(Boolean))];
  const models = await Promise.all(
    modelIds.map((modelId) => input.getModelById(modelId).catch(() => null)),
  );
  const modelById = new Map(
    models.filter((model): model is Model => model !== null).map((model) => [model.model_id, model]),
  );
  const cardsById = new Map(input.cards.map((card) => [card.card_id, card]));
  const providersById = new Map(
    input.providers.map((provider) => [provider.provider_id, provider]),
  );
  const usersById = new Map(
    input.members.map((member) => [member.user.user_id, member.user]),
  );

  return logs.map((log) => {
    const card = cardsById.get(log.card_id);
    const provider = providersById.get(log.provider_id);
    const owner = provider ? usersById.get(provider.owner_id) ?? null : null;
    const model = modelById.get(log.model_id) ?? null;
    const providerName = provider
      ? providerCatalog[provider.provider_key as ProviderCatalogKey]?.label ?? provider.name
      : "";
    return {
      ...log,
      card_name: card?.name ?? "",
      provider_name: providerName,
      provider_key: provider?.provider_key ?? "",
      provider_owner: owner
        ? { user_id: owner.user_id, name: owner.name, avatar_url: owner.avatar_url }
        : null,
      model_name: model?.display_name ?? null,
    };
  });
}
