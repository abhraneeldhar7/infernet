"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

import { workspaceService } from "@/lib/services/workspace";
import { ACTIVE_WORKSPACE_COOKIE } from "./queries";

export async function setActiveWorkspaceAction(workspaceId: string): Promise<void> {
  const { isAuthenticated } = await auth();
  if (!isAuthenticated) {
    throw new Error("Unauthorized");
  }

  const available = await workspaceService.list();
  if (!available.some((workspace) => workspace.workspace_id === workspaceId)) {
    throw new Error("Workspace not found");
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_WORKSPACE_COOKIE, workspaceId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  revalidatePath("/", "layout");
}
