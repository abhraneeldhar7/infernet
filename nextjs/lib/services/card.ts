import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Card } from "@/lib/types";

export const cardService = {
  list: (token: string, workspaceId: string): Promise<Card[]> =>
    apiRequest<Card[]>(ENDPOINTS.card.list(workspaceId), token),

  create: (token: string, workspaceId: string, input: Card): Promise<{ card: Card; api_key: string }> =>
    apiRequest<{ card: Card; api_key: string }>(ENDPOINTS.card.create(workspaceId), token, "POST", input),

  get: (token: string, cardId: string): Promise<Card> =>
    apiRequest<Card>(ENDPOINTS.card.get(cardId), token),

  update: (token: string, cardId: string, input: Card): Promise<Card> =>
    apiRequest<Card>(ENDPOINTS.card.get(cardId), token, "PATCH", input),

  remove: (token: string, cardId: string): Promise<void> =>
    apiRequest<void>(ENDPOINTS.card.get(cardId), token, "DELETE"),
};
