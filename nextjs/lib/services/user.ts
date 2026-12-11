import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { User } from "@/lib/types";

export const userService = {
  me: (): Promise<User> => apiRequest<User>(ENDPOINTS.user.me()),

  updateMe: (input: User): Promise<User> =>
    apiRequest<User>(ENDPOINTS.user.updateMe(), "PATCH", input),

  async ping(): Promise<boolean> {
    const response = await fetch(ENDPOINTS.health.ping(), { cache: "no-store" });
    return response.ok;
  },
};
