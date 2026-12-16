"use client";

import { cn } from "cn";
import Image from "next/image";
import { useEffect, useState } from "react";
import { CircularProgress } from "@/components/ui/circular-progress";
import { formatNumber } from "@/lib/utils";
import type { Card } from "@/lib/services/card";
import type { Model } from "@/lib/schema";
import type { Provider } from "@/lib/services/provider";
import type { User } from "@/lib/services/user";
import { usageService } from "@/lib/services/usage";
import { useWorkspaces } from "@/components/providers/workspace-provider";

export interface AccessCardProps {
  user?: User;
  provider?: Provider | null;
  model?: Model | null;
  card: Card;
  usage?: {
    usedTokens: number;
  };
  className?: string;
}

type AccessCardViewProps = {
  user: User | null;
  provider: Provider | null;
  model: Model | null;
  card: Card;
  usage: { usedTokens: number } | undefined;
  className?: string;
};

function AccessCardView({
  user,
  provider,
  model,
  card,
  usage,
  className,
}: AccessCardViewProps) {
  const providerModel = [
    provider?.name ?? provider?.provider_key ?? "",
    model?.display_name ?? model?.model_id ?? "",
  ]
    .filter(Boolean)
    .join(" / ");
  const usedTokens = usage?.usedTokens ?? 0;
  const tokenLimit = card.token_limit;
  const tokenText =
    tokenLimit === null
      ? ""
      : `${formatNumber(usedTokens)}/${formatNumber(tokenLimit)}`;
  const progress =
    tokenLimit !== null && tokenLimit > 0
      ? Math.min(100, Math.max(0, (usedTokens / tokenLimit) * 100))
      : 0;

  return (
    <div className={cn("@container rounded-[12px] aspect-[1.7/1] bg-[#101010] relative overflow-hidden", className)}>
      <div className="h-[150%] w-[20%] blur-[80px] bg-[white] absolute -right-5 top-[50%] translate-y-[-50%] rotate-[10deg] rounded-[50%]" />
      <div className="z-[2] text-[white] w-full h-full p-[3%] flex flex-col">
        <div className="flex items-center gap-[3.5%]">
          <Image
            src="/logos/infernet_logo_light_transparent_trimmed.png"
            className="w-[6.2%] aspect-square object-cover"
            alt=""
            height={100}
            width={100}
          />
          <p className="text-[4.4cqw]">{user?.name ?? ""}</p>
        </div>
        <div className="flex-1 w-full pt-[10cqw]">
          <div className="px-1 space-y-3">
            <h4 className="text-[8cqw] truncate leading-none">{card.name}</h4>
            <div>
              <p className="text-[3.4cqw] text-muted font-[300]">
                {providerModel}
              </p>
            </div>
          </div>
        </div>
        {tokenLimit !== null && (
          <div className="flex justify-end items-center gap-2">
            <p className="leading-none text-[3.2cqw]">{tokenText}</p>
            <CircularProgress value={progress} className="w-[4.5cqw] aspect-square" strokeWidth={15} />
          </div>
        )}
      </div>
    </div>
  );
}

function ResolvedAccessCard({
  user,
  provider,
  model,
  card,
  usage,
  className,
}: AccessCardProps) {
  const { getUserById, getUserProviderById, getModelById } = useWorkspaces();
  const [resolvedUser, setResolvedUser] = useState<User | null>(user ?? null);
  const [resolvedProvider, setResolvedProvider] = useState<Provider | null>(provider ?? null);
  const [resolvedModel, setResolvedModel] = useState<Model | null>(model ?? null);
  const [resolvedUsage, setResolvedUsage] = useState<{ usedTokens: number } | undefined>(usage);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        let nextProvider = provider;
        if (provider === undefined && card.provider_id) {
          nextProvider = await getUserProviderById(card.provider_id);
        }

        let nextModel = model;
        if (model === undefined && card.model_id && nextProvider) {
          nextModel = await getModelById(nextProvider.provider_key, card.model_id);
        }

        let nextUser = user;
        if (user === undefined) {
          nextUser = await getUserById(card.owner_id);
        }

        let nextUsage = usage;
        if (usage === undefined && card.token_limit !== null && card.card_id) {
          const summary = await usageService.summary({
            workspaceId: card.workspace_id,
            cardId: card.card_id,
            range: card.token_limit_window ?? "day",
          });
          nextUsage = { usedTokens: summary.total_tokens };
        }

        if (cancelled) return;
        setResolvedProvider(nextProvider ?? null);
        setResolvedModel(nextModel ?? null);
        setResolvedUser(nextUser ?? null);
        setResolvedUsage(nextUsage);
      } catch {
        return;
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [
    card.card_id,
    card.owner_id,
    card.provider_id,
    card.model_id,
    card.workspace_id,
    card.token_limit,
    card.token_limit_window,
    user,
    provider,
    model,
    usage,
    getUserById,
    getUserProviderById,
    getModelById,
  ]);

  return (
    <AccessCardView
      user={resolvedUser}
      provider={resolvedProvider}
      model={resolvedModel}
      card={card}
      usage={resolvedUsage}
      className={className}
    />
  );
}

export default function AccessCard(props: AccessCardProps) {
  const { user, provider, model, usage, card } = props;
  const needsUser = user === undefined;
  const needsProvider = provider === undefined && Boolean(card.provider_id);
  const needsModel = model === undefined && Boolean(card.model_id);
  const needsUsage =
    usage === undefined && card.token_limit !== null && Boolean(card.card_id);

  if (!needsUser && !needsProvider && !needsModel && !needsUsage) {
    return (
      <AccessCardView
        user={user ?? null}
        provider={provider ?? null}
        model={model ?? null}
        card={card}
        usage={usage}
        className={props.className}
      />
    );
  }

  return <ResolvedAccessCard {...props} />;
}
