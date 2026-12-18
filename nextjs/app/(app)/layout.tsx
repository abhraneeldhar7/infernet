import { UserProvider } from "@/components/providers/user-provider";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <UserProvider initialUser={null}>
      <WorkspaceProvider initialActiveWorkspace={null} initialAvailableWorkspaces={[]}>
        {children}
      </WorkspaceProvider>
    </UserProvider>
  );
}
