import "server-only";

import { cache } from "react";

import { cardService, type CardWithNames } from "@/lib/services/card";
import { getShellData } from "@/features/workspaces/queries";

export const getWorkspaceCards = cache(async (): Promise<CardWithNames[]> => {
  const { activeWorkspace } = await getShellData();
  if (!activeWorkspace) {
    return [];
  }
  return cardService.list(activeWorkspace.workspace_id);
});
