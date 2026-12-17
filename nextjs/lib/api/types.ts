import type {
  Card,
  Model,
  TokenLimitWindow,
  User,
  UserProvider,
  Workspace,
  WorkspaceMemberRole,
} from "@/lib/schema";

export type Membership = {
  workspace_id: string;
  role: WorkspaceMemberRole;
};

export type MeResponse = {
  user: User;
  membership: Membership[];
};

export type UpdateUserInput = {
  name?: string;
  image?: File;
};

export type UpdateWorkspaceInput = {
  name?: string;
};

export type WorkspaceActiveResponse = {
  active: Workspace | null;
  workspaces: Workspace[];
};

export type ProviderCatalogueEntry = {
  key: string;
  label: string;
  base_url: string;
  home_url: string;
  default_model: string | null;
  models_url: string | null;
};

export type ProviderInfo = {
  provider_data: ProviderCatalogueEntry;
  models_count: {
    total: number;
    free: number;
  };
};

export type UpdateProviderInput = {
  name?: string;
  api_key?: string;
};

export type ConnectProviderInput = {
  provider_key: string;
  api_key: string;
  name: string;
};

export type CardWithNames = Card & {
  owner_name: string;
  provider_name: string;
  model_name: string | null;
};

export type CreateCardResponse = {
  card: Card;
  api_key: string;
};

export type CreateCardInput = {
  owner_id: string;
  provider_id: string;
  name: string;
  model_id?: string | null;
  status?: Card["status"];
  token_limit?: number | null;
  token_limit_window?: TokenLimitWindow | null;
};

export type UpdateCardInput = {
  name?: string;
  model_id?: string | null;
  status?: Card["status"];
  token_limit?: number | null;
  token_limit_window?: TokenLimitWindow | null;
};

export type UsageMetric = "tokens" | "usd";

export type UsageRangePreset = "1h" | "today" | "7d" | "month";

export type UsageRange = UsageRangePreset | "custom";

export type UsageRangeSelection =
  | { kind: "preset"; range: UsageRangePreset }
  | { kind: "custom"; from: Date; to: Date };

export type UsageFilters = {
  workspaceId: string;
  cardId?: string;
  providerId?: string;
  modelId?: string;
  from?: string;
  to?: string;
};

export type GatewayModel = {
  id: string;
  object: string;
  created: number;
  owned_by: string;
};

export type GatewayModelsResponse = {
  object: string;
  data: GatewayModel[];
};

export type ProviderWithModels = {
  provider: UserProvider;
  models: Model[];
};
