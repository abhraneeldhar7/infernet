import "server-only";

import { apiRequest } from "@/lib/api/server";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Card, TokenLimitWindow } from "@/lib/schema";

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

export const cardService = {
  list: (workspaceId: string, providerId?: string): Promise<CardWithNames[]> =>
    apiRequest<CardWithNames[]>(ENDPOINTS.card.list(workspaceId, providerId)),

  create: (workspaceId: string, input: CreateCardInput): Promise<CreateCardResponse> =>
    apiRequest<CreateCardResponse>(ENDPOINTS.card.create(workspaceId), "POST", input),

  get: (cardId: string): Promise<CardWithNames> =>
    apiRequest<CardWithNames>(ENDPOINTS.card.get(cardId)),

  update: (cardId: string, input: UpdateCardInput): Promise<Card> =>
    apiRequest<Card>(ENDPOINTS.card.update(cardId), "PATCH", input),

  remove: (cardId: string): Promise<void> =>
    apiRequest<void>(ENDPOINTS.card.remove(cardId), "DELETE"),
};
