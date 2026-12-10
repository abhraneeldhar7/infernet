import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Card, CardCreateResult, CardStatus, Reply } from "@/lib/types";

export const cardService = {
  list: (workspaceId: string): Promise<Card[]> =>
    apiRequest<Card[]>(ENDPOINTS.card.list(workspaceId)),

  create: (
    workspaceId: string,
    input: { name: string; provider_id: string; model_id: string },
  ): Promise<CardCreateResult> =>
    apiRequest<CardCreateResult>(ENDPOINTS.card.create(workspaceId), "POST", input),

  get: (workspaceId: string, cardId: string): Promise<Card> =>
    apiRequest<Card>(ENDPOINTS.card.get(workspaceId, cardId)),

  update: (
    workspaceId: string,
    cardId: string,
    input: { name?: string; status?: CardStatus },
  ): Promise<Card> =>
    apiRequest<Card>(ENDPOINTS.card.update(workspaceId, cardId), "PATCH", input),

  remove: (workspaceId: string, cardId: string): Promise<Reply> =>
    apiRequest<Reply>(ENDPOINTS.card.remove(workspaceId, cardId), "DELETE"),
};
