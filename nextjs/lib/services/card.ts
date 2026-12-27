import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Card, CardInference } from "@/lib/entity";
import type { UserSummary } from "@/lib/services/user";

export type CardInferenceDetails = CardInference & {
  provider_name: string;
  provider_key: string;
  model_name: string | null;
};

export type CardDetails = Omit<Card, "key_hash" | "inference"> & {
  key_hash: null;
  inference: CardInferenceDetails[];
  owner: UserSummary;
  used_tokens: number | null;
};

export type CreateCardResponse = {
  card: CardDetails;
  api_key: string;
};

export type CreateCardInput = Pick<
  Card,
  "workspace_id" | "owner_id" | "key_hash" | "name" | "inference"
> &
  Partial<Pick<Card, "status" | "token_limit" | "token_limit_window">>;

export const cardService = {
  list: async (workspaceId: string, providerId?: string): Promise<CardDetails[]> => {
    const res = await apiRequest<CardDetails[]>(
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

  get: async (cardId: string): Promise<CardDetails> => {
    const res = await apiRequest<CardDetails>(ENDPOINTS.card.get(cardId));
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  update: async (cardId: string, input: Card): Promise<CardDetails> => {
    const res = await apiRequest<CardDetails>(
      ENDPOINTS.card.update(cardId),
      "PATCH",
      input,
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  resetKey: async (cardId: string): Promise<CreateCardResponse> => {
    const res = await apiRequest<CreateCardResponse>(
      ENDPOINTS.card.resetKey(cardId),
      "POST",
    );
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  delete: async (cardId: string): Promise<void> => {
    const res = await apiRequest<void>(ENDPOINTS.card.delete(cardId), "DELETE");
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },
};
