import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { UpdateUserInput, User } from "@/lib/schema";

export const userService = {
  me: (token: string): Promise<User> => apiRequest<User>(ENDPOINTS.user.me(), token),

  update: (token: string, input: UpdateUserInput): Promise<User> =>
    apiRequest<User>(ENDPOINTS.user.update(), token, "PATCH", input),

  completeOnboarding: (token: string): Promise<void> =>
    apiRequest<void>(ENDPOINTS.user.completeOnboarding(), token, "POST"),
};
