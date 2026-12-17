import "server-only";

import { apiRequest } from "@/lib/api/server";
import type {
  CardWithNames,
  CreateCardInput,
  CreateCardResponse,
  UpdateCardInput,
} from "@/lib/api/types";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Card } from "@/lib/schema";

export type {
  CardWithNames,
  CreateCardInput,
  CreateCardResponse,
  UpdateCardInput,
} from "@/lib/api/types";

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
