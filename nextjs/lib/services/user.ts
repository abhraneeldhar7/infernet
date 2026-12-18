import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/endpoints";
import type { User, WorkspaceMemberRole } from "@/lib/schema";

export type Membership = {
  workspace_id: string;
  role: WorkspaceMemberRole;
};

export type MeResponse = {
  user: User;
  membership: Membership[];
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

  getById: async (userId: string): Promise<User> => {
    const res = await apiRequest<User>(ENDPOINTS.user.get(userId));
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
