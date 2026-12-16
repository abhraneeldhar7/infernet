import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { WorkspaceMemberRole } from "@/lib/services/workspace";

export type User = {
  user_id: string;
  email: string;
  name: string | null;
  avatar_url: string | null;
  created_at: string;
};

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
  me: (): Promise<MeResponse> => apiRequest<MeResponse>(ENDPOINTS.user.me()),

  getById: (userId: string): Promise<User> => apiRequest<User>(ENDPOINTS.user.get(userId)),

  update: (input: UpdateUserInput): Promise<User> => {
    const form = new FormData();
    if (input.name !== undefined) {
      form.set("name", input.name);
    }
    if (input.image) {
      form.set("image", input.image);
    }
    return apiRequest<User>(ENDPOINTS.user.update(), "PATCH", form);
  },

  completeOnboarding: (): Promise<void> =>
    apiRequest<void>(ENDPOINTS.user.completeOnboarding(), "POST"),
};
