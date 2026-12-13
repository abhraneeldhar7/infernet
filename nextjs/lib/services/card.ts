import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";

export type CardStatus = "active" | "paused";

export type TokenLimitWindow = "day" | "month";

export type Card = {
  card_id: string;
  workspace_id: string;
  owner_id: string;
  provider_id: string;
  name: string;
  model_id: string | null;
  status: CardStatus;
  key_hash: string;
  token_limit: number | null;
  token_limit_window: TokenLimitWindow | null;
  created_at: string;
  updated_at: string;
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
  status?: CardStatus;
  token_limit?: number | null;
  token_limit_window?: TokenLimitWindow | null;
};

export type UpdateCardInput = {
  name?: string;
  model_id?: string | null;
  status?: CardStatus;
  token_limit?: number | null;
  token_limit_window?: TokenLimitWindow | null;
};

export const cardService = {
  list: (workspaceId: string): Promise<Card[]> =>
    apiRequest<Card[]>(ENDPOINTS.card.list(workspaceId)),

  create: (workspaceId: string, input: CreateCardInput): Promise<CreateCardResponse> =>
    apiRequest<CreateCardResponse>(ENDPOINTS.card.create(workspaceId), "POST", input),

  get: (cardId: string): Promise<Card> =>
    apiRequest<Card>(ENDPOINTS.card.get(cardId)),

  update: (cardId: string, input: UpdateCardInput): Promise<Card> =>
    apiRequest<Card>(ENDPOINTS.card.get(cardId), "PATCH", input),

  remove: (cardId: string): Promise<void> =>
    apiRequest<void>(ENDPOINTS.card.get(cardId), "DELETE"),
};
