import AvailableProviders from "@/components/dashboard/providers/available-providers";
import ConnectedProviders from "@/components/dashboard/providers/connected-providers";
import DashboardScreenTitle from "@/components/dashboard/scree-title";
import { bootstrapService } from "@/lib/services/bootstrap";
import { providerService } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import { usageRangeDates } from "@/lib/usage/range";

export default async function ProvidersPage() {
  const { active_workspace } = await bootstrapService.get();
  const workspaceId = active_workspace.workspace_id;
  const { from, to } = usageRangeDates({ kind: "preset", range: "7d" });

  const [providers, catalogue, logs] = await Promise.all([
    providerService.list(workspaceId),
    providerService.catalogue(),
    usageService.logs({ workspaceId, from, to, limit: 1000 }),
  ]);

  return (
    <div className="content-max mx-auto space-y-10 pt-10">
      <DashboardScreenTitle title="Connected" description="All your current usage is fed by these connected providers." />
      <ConnectedProviders
        providers={providers}
        catalogue={catalogue}
        logs={logs.items}
      />
      <AvailableProviders
        workspaceId={workspaceId}
        providers={providers}
        catalogue={catalogue}
      />
    </div>
  );
}
