import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Me, Reply } from "@/lib/types";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export const userService = {
  me: (): Promise<Me> => apiRequest<Me>(ENDPOINTS.user.me()),

  deleteMe: (): Promise<Reply> => apiRequest<Reply>(ENDPOINTS.user.deleteMe(), "DELETE"),

  async ping(): Promise<boolean> {
    const response = await fetch(ENDPOINTS.health.liveness(), { cache: "no-store" });
    return response.ok;
  },
};

export { BASE_URL };
