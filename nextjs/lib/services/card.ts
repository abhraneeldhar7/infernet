import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Card } from "@/lib/types";

export const cardService = {
  list: (workspaceId: string): Promise<Card[]> =>
    apiRequest<Card[]>(ENDPOINTS.card.list(workspaceId)),

  create: (workspaceId: string, input: Card): Promise<{ card: Card; api_key: string }> =>
    apiRequest<{ card: Card; api_key: string }>(ENDPOINTS.card.create(workspaceId), "POST", input),

  get: (workspaceId: string, cardId: string): Promise<Card> =>
    apiRequest<Card>(ENDPOINTS.card.get(workspaceId, cardId)),

  update: (workspaceId: string, cardId: string, input: Card): Promise<Card> =>
    apiRequest<Card>(ENDPOINTS.card.update(workspaceId, cardId), "PATCH", input),

  remove: (workspaceId: string, cardId: string): Promise<void> =>
    apiRequest<void>(ENDPOINTS.card.remove(workspaceId, cardId), "DELETE"),
};
