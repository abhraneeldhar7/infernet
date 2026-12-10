/**
 * types mirroring the fastapi response schemas.
 * snake_case stays as is, the api is the source of truth.
 */
export type User = {
  user_id: string;
  clerk_user_id: string;
  email: string;
  name: string | null;
  created_at: string;
};

export type Workspace = {
  workspace_id: string;
  name: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
};

export type Me = {
  user: User;
  workspace: Workspace;
};

export type ProviderCatalogItem = {
  key: string;
  label: string;
  base_url: string;
  docs: string;
  note: string | null;
};

export type Provider = {
  provider_id: string;
  workspace_id: string;
  provider_key: string;
  name: string | null;
  created_at: string;
  updated_at: string;
};

export type ProviderCreateResult = {
  provider: Provider;
  models_indexed: number;
};

export type Model = {
  model_id: string;
  provider_key: string;
  user_provider_id: string;
  created_at: string;
};

export type CardStatus = "active" | "paused";

export type Card = {
  card_id: string;
  workspace_id: string;
  owner_id: string;
  name: string;
  provider_id: string;
  model_id: string;
  status: CardStatus;
  created_at: string;
  updated_at: string;
};

export type CardCreateResult = {
  card: Card;
  api_key: string;
};

export type Reply = {
  ok: boolean;
  detail: string | null;
};
