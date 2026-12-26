// Mirrors fastapi/app/core/security.py (FastAPI is source of truth)
import type { WorkspaceMemberRole } from "@/lib/entity";

export type Action =
  | "view-card"
  | "create-card"
  | "edit-card"
  | "delete-card"
  | "view-provider"
  | "create-provider"
  | "edit-provider"
  | "delete-provider"
  | "view-workspace"
  | "edit-workspace"
  | "delete-workspace"
  | "burn-data"
  | "view-usage"
  | "manage-members";

export const ROLE_PERMISSIONS: Record<WorkspaceMemberRole, Action[]> = {
  owner: [
    "view-card",
    "create-card",
    "edit-card",
    "delete-card",
    "view-provider",
    "create-provider",
    "edit-provider",
    "delete-provider",
    "view-workspace",
    "edit-workspace",
    "delete-workspace",
    "burn-data",
    "view-usage",
    "manage-members",
  ],
  admin: [
    "view-card",
    "create-card",
    "edit-card",
    "delete-card",
    "view-provider",
    "create-provider",
    "edit-provider",
    "delete-provider",
    "view-workspace",
    "edit-workspace",
    "delete-workspace",
    "burn-data",
    "view-usage",
    "manage-members",
  ],
  member: [
    "view-card",
    "create-card",
    "view-provider",
    "create-provider",
    "view-workspace",
    "view-usage",
  ],
};

export function can(
  role: WorkspaceMemberRole | null | undefined,
  action: Action,
): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].includes(action);
}
