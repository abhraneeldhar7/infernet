import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type { ClerkMembership, User } from "@/lib/entity";

export type UserSummary = Pick<User, "user_id" | "name" | "avatar_url">;

export type MeResponse = {
  user: User;
  membership: ClerkMembership[];
};

export type UpdateUserInput = {
  name?: string;
  image?: File;
};

export const userService = {
  me: async (): Promise<MeResponse> => {
    const res = await apiRequest<MeResponse>(ENDPOINTS.user.me());
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  update: async (input: UpdateUserInput): Promise<User> => {
    const form = new FormData();
    if (input.name !== undefined) {
      form.set("name", input.name);
    }
    if (input.image) {
      form.set("image", input.image);
    }
    const res = await apiRequest<User>(ENDPOINTS.user.update(), "PATCH", form);
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },

  completeOnboarding: async (): Promise<void> => {
    const res = await apiRequest<void>(ENDPOINTS.user.completeOnboarding(), "POST");
    if (!res.ok) throw new Error(res.error);
    return res.data;
  },
};
