import "server-only";

import { apiKeyRequest } from "@/lib/api/server";
import type { GatewayModelsResponse } from "@/lib/api/types";
import { ENDPOINTS } from "@/lib/endpoints";

export type { GatewayModel, GatewayModelsResponse } from "@/lib/api/types";

export const gatewayService = {
  models: (apiKey: string): Promise<GatewayModelsResponse> =>
    apiKeyRequest<GatewayModelsResponse>(ENDPOINTS.gateway.models(), apiKey),

  // non streaming calls only, stream true returns server sent events
  chat: (apiKey: string, body: Record<string, unknown>): Promise<unknown> =>
    apiKeyRequest<unknown>(ENDPOINTS.gateway.chatCompletions(), apiKey, "POST", body),
};
