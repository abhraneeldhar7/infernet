import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type {
  Card,
  CreateCardInput,
  CreateCardResponse,
  UpdateCardInput,
} from "@/lib/schema";

export const cardService = {
  list: (token: string, workspaceId: string): Promise<Card[]> =>
    apiRequest<Card[]>(ENDPOINTS.card.list(workspaceId), token),

  create: (token: string, workspaceId: string, input: CreateCardInput): Promise<CreateCardResponse> =>
    apiRequest<CreateCardResponse>(ENDPOINTS.card.create(workspaceId), token, "POST", input),

  get: (token: string, cardId: string): Promise<Card> =>
    apiRequest<Card>(ENDPOINTS.card.get(cardId), token),

  update: (token: string, cardId: string, input: UpdateCardInput): Promise<Card> =>
    apiRequest<Card>(ENDPOINTS.card.get(cardId), token, "PATCH", input),

  remove: (token: string, cardId: string): Promise<void> =>
    apiRequest<void>(ENDPOINTS.card.get(cardId), token, "DELETE"),
};
