import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { User } from "@/lib/types";

export const userService = {
  me: (token: string): Promise<User> => apiRequest<User>(ENDPOINTS.user.me(), token),
};
