import { UserProvider } from "@/components/providers/user-provider";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { bootstrapService } from "@/lib/services/bootstrap";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const bootstrap = await bootstrapService.get();

  return (
    <UserProvider initialUser={bootstrap.user}>
      <WorkspaceProvider
        initialActiveWorkspace={bootstrap.active_workspace}
        initialAvailableWorkspaces={bootstrap.available_workspaces}
      >
        {children}
      </WorkspaceProvider>
    </UserProvider>
  );
}
