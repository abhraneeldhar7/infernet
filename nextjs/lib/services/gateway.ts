import "server-only";

import { apiKeyRequest } from "@/lib/api/server";
import { ENDPOINTS } from "@/lib/endpoints";

export type GatewayModel = {
  id: string;
  object: string;
  created: number;
  owned_by: string;
};

export type GatewayModelsResponse = {
  object: string;
  data: GatewayModel[];
};

export const gatewayService = {
  models: (apiKey: string): Promise<GatewayModelsResponse> =>
    apiKeyRequest<GatewayModelsResponse>(ENDPOINTS.gateway.models(), apiKey),

  // non streaming calls only, stream true returns server sent events
  chat: (apiKey: string, body: Record<string, unknown>): Promise<unknown> =>
    apiKeyRequest<unknown>(ENDPOINTS.gateway.chatCompletions(), apiKey, "POST", body),
};
