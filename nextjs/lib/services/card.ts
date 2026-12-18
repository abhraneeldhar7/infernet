import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Card, TokenLimitWindow } from "@/lib/schema";

export type CardWithNames = Card & {
  owner_name: string;
  provider_name: string;
  model_name: string | null;
  used_tokens: number | null;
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
  list: async (workspaceId: string, providerId?: string): Promise<CardWithNames[]> => {
    const res = await apiRequest<CardWithNames[]>(
      ENDPOINTS.card.list(workspaceId, providerId),
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  create: async (workspaceId: string, input: CreateCardInput): Promise<CreateCardResponse> => {
    const res = await apiRequest<CreateCardResponse>(
      ENDPOINTS.card.create(workspaceId),
      "POST",
      input,
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  get: async (cardId: string): Promise<CardWithNames> => {
    const res = await apiRequest<CardWithNames>(ENDPOINTS.card.get(cardId));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  update: async (cardId: string, input: UpdateCardInput): Promise<Card> => {
    const res = await apiRequest<Card>(
      ENDPOINTS.card.update(cardId),
      "PATCH",
      input,
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  remove: async (cardId: string): Promise<void> => {
    const res = await apiRequest<void>(ENDPOINTS.card.remove(cardId), "DELETE");
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },
};
