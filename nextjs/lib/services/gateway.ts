/**
 * app facing access to the gateway.
 * this one is not server only: third party apps call it with their api-key.
 */
import { ENDPOINTS } from "@/lib/endpoints";

export type GatewayModel = {
  id: string;
  object: "model";
  created: number;
  owned_by: string;
};

export const gatewayService = {
  async listModels(apiKey: string): Promise<GatewayModel[]> {
    const response = await fetch(ENDPOINTS.gateway.models(), {
      headers: { "api-key": apiKey },
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(`gateway replied ${response.status}`);
    }
    const body = (await response.json()) as { data: GatewayModel[] };
    return body.data;
  },

  async chat(apiKey: string, body: Record<string, unknown>): Promise<unknown> {
    const response = await fetch(ENDPOINTS.gateway.chatCompletions(), {
      method: "POST",
      headers: { "api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(`gateway replied ${response.status}`);
    }
    return response.json();
  },
};
