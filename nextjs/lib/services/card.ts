import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Card } from "@/lib/entity";
import type { UserSummary } from "@/lib/services/user";

export type CardSummary = Omit<Card, "key_hash"> & {
  key_hash: null;
  owner: UserSummary | null;
  used_tokens: number | null;
  model_name: string | null;
};

export type CardDetails = CardSummary & {
  owner: UserSummary;
};

export type CreateCardResponse = {
  card: CardDetails;
  api_key: string;
};

export type CreateCardInput = Pick<
  Card,
  "workspace_id" | "owner_id" | "key_hash" | "name" | "mode" | "allowed_provider_ids" | "fixed_model_id"
> &
  Partial<Pick<Card, "status" | "token_limit" | "token_limit_window">>;

export const cardService = {
  list: async (workspaceId: string, providerId?: string): Promise<CardSummary[]> => {
    const res = await apiRequest<CardSummary[]>(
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
