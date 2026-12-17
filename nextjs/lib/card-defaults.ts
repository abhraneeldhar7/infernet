import type { TokenLimitWindow, User, UserProvider, Workspace } from "@/lib/schema";
import type { CardWithNames } from "@/lib/services/card";

export const NEW_CARD_DEFAULTS = {
  name: "Card Name",
  status: "active" as const,
  token_limit: 10_000_000,
  token_limit_window: "day" as const,
};

export function buildPreviewCard({
  workspace,
  user,
  provider,
  name,
  modelId,
  modelName,
  tokenLimit,
  tokenWindow,
}: {
  workspace: Workspace;
  user: User;
  provider: UserProvider | null;
  name: string;
  modelId: string | null;
  modelName: string | null;
  tokenLimit: number | null;
  tokenWindow: TokenLimitWindow;
}): CardWithNames {
  const now = new Date().toISOString();
  return {
    card_id: "",
    workspace_id: workspace.workspace_id,
    owner_id: user.user_id,
    owner_name: user.name,
    provider_id: provider?.provider_id ?? "",
    provider_name: provider?.name ?? "",
    name,
    model_id: modelId,
    model_name: modelName,
    status: NEW_CARD_DEFAULTS.status,
    key_hash: "",
    token_limit: tokenLimit,
    token_limit_window: tokenLimit === null ? null : tokenWindow,
    created_at: now,
    updated_at: now,
  };
}
