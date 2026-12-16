import type { Card, TokenLimitWindow } from "@/lib/services/card";
import type { Provider } from "@/lib/services/provider";
import type { User } from "@/lib/services/user";
import type { Workspace } from "@/lib/services/workspace";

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
  tokenLimit,
  tokenWindow,
}: {
  workspace: Workspace;
  user: User;
  provider: Provider | null;
  name: string;
  modelId: string | null;
  tokenLimit: number | null;
  tokenWindow: TokenLimitWindow;
}): Card {
  const now = new Date().toISOString();
  return {
    card_id: "",
    workspace_id: workspace.workspace_id,
    owner_id: user.user_id,
    provider_id: provider?.provider_id ?? "",
    name,
    model_id: modelId,
    status: NEW_CARD_DEFAULTS.status,
    key_hash: "",
    token_limit: tokenLimit,
    token_limit_window: tokenLimit === null ? null : tokenWindow,
    created_at: now,
    updated_at: now,
  };
}
