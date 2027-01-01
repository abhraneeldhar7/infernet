import type { InferenceMode } from "@/lib/entity";

export const NEW_CARD_DEFAULTS = {
  name: "Card Name",
  status: "active" as const,
  token_limit: 10_000_000,
  token_limit_window: "day" as const,
};

export type PreviewCard = {
  name: string;
  mode: InferenceMode;
  fixed_model_ids: string[];
  model_name: string | null;
  used_tokens: number;
  token_limit: number | null;
};

export function buildPreviewCard({
  name,
  mode,
  fixedModelIds,
  modelName,
  tokenLimit,
}: {
  name: string;
  mode: InferenceMode;
  fixedModelIds: string[];
  modelName: string | null;
  tokenLimit: number | null;
}): PreviewCard {
  return {
    name,
    mode,
    fixed_model_ids: fixedModelIds,
    model_name: modelName,
    used_tokens: 0,
    token_limit: tokenLimit,
  };
}
