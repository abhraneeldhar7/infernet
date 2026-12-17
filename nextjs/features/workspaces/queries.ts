import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import type { Workspace } from "@/lib/schema";
import { userService } from "@/lib/services/user";
import { workspaceService } from "@/lib/services/workspace";

export const ACTIVE_WORKSPACE_COOKIE = "infernet.active_workspace";

export type ShellData = {
  user: Awaited<ReturnType<typeof userService.me>>["user"];
  activeWorkspace: Workspace | null;
  workspaces: Workspace[];
};

export const getActiveWorkspace = cache(async () => {
  const cookieStore = await cookies();
  const requestedWorkspaceId = cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value ?? null;
  return workspaceService.active(requestedWorkspaceId);
});

export const getShellData = cache(async (): Promise<ShellData> => {
  const [me, active] = await Promise.all([userService.me(), getActiveWorkspace()]);

  return {
    user: me.user,
    activeWorkspace: active.active,
    workspaces: active.workspaces,
  };
});
