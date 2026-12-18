import { cache } from "react";

import { UserProvider } from "@/components/providers/user-provider";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { workspaceService } from "@/lib/services/workspace";
import { userService } from "@/lib/services/user";

const getActiveWorkspace = cache(() => workspaceService.active());
const getMe = cache(() => userService.me());

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [{ active, workspaces }, { user }] = await Promise.all([
    getActiveWorkspace(),
    getMe(),
  ]);

  return (
    <UserProvider initialUser={user}>
      <WorkspaceProvider initialActive={active} initialWorkspaces={workspaces}>
        {children}
      </WorkspaceProvider>
    </UserProvider>
  );
}
