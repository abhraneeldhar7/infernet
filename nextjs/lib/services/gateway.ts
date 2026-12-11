import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";

export type GatewayModel = {
  id: string;
  object: string;
  created: number;
  owned_by: string;
};

export const gatewayService = {
  models: (apiKey: string): Promise<GatewayModel[]> =>
    apiRequest<GatewayModel[]>(ENDPOINTS.gateway.models(), apiKey),

  chat: (apiKey: string, body: Record<string, unknown>): Promise<unknown> =>
    apiRequest<unknown>(ENDPOINTS.gateway.chatCompletions(), apiKey, "POST", body),
};
