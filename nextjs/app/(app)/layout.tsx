import { UserProvider } from "@/components/providers/user-provider";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { getActiveWorkspace } from "@/lib/server/active-workspace";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { active, workspaces } = await getActiveWorkspace();

  return (
    <UserProvider>
      <WorkspaceProvider initialActive={active} initialWorkspaces={workspaces}>
        {children}
      </WorkspaceProvider>
    </UserProvider>
  );
}
