import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Card, CardInference, TokenLimitWindow } from "@/lib/schema";

export type CardWithUsage = Card & {
  used_tokens: number | null;
};

export type CardInferenceWithNames = CardInference & {
  provider_name: string;
  model_name: string | null;
};

export type CardWithNames = Omit<CardWithUsage, "inference"> & {
  owner_name: string;
  inference: CardInferenceWithNames[];
};

export type CreateCardResponse = {
  card: Card;
  api_key: string;
};

export type CreateCardInput = {
  owner_id: string;
  name: string;
  inference: CardInference[];
  status?: Card["status"];
  token_limit?: number | null;
  token_limit_window?: TokenLimitWindow | null;
};

export type UpdateCardInput = {
  name?: string;
  inference?: CardInference[];
  status?: Card["status"];
  token_limit?: number | null;
  token_limit_window?: TokenLimitWindow | null;
};

export const cardService = {
  list: async (workspaceId: string, providerId?: string): Promise<CardWithUsage[]> => {
    const res = await apiRequest<CardWithUsage[]>(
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

  get: async (cardId: string): Promise<CardWithUsage> => {
    const res = await apiRequest<CardWithUsage>(ENDPOINTS.card.get(cardId));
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
