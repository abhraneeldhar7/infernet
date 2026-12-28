import AvailableProviders from "@/components/providers/available-providers";
import ConnectedProviders from "@/components/providers/connected-providers";
import ScreenTitle from "@/components/shared/screen-title";
import { bootstrapService } from "@/lib/services/bootstrap";
import { can } from "@/lib/permissions";
import { providerService } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import { usageRangeDates } from "@/lib/usage/range";

export default async function ProvidersPage() {
  const { active_workspace, membership } = await bootstrapService.get();
  const workspaceId = active_workspace.workspace_id;
  const role = membership.find((entry) => entry.workspaceId === workspaceId)?.role;
  const { from, to } = usageRangeDates({ kind: "preset", range: "7d" });

  const [providers, catalogue, logs] = await Promise.all([
    providerService.list(workspaceId),
    providerService.catalogue(),
    usageService.logs({ workspaceId, from, to, limit: 1000 }),
  ]);

  return (
    <div className="content-max mx-auto space-y-10 pt-10">
      <ScreenTitle title="Connected" description="All your current usage is fed by these connected providers." />
      <ConnectedProviders
        providers={providers}
        catalogue={catalogue}
        logs={logs.items}
        switchDisabled={!can(role, "edit-provider")}
      />
      <AvailableProviders
        workspaceId={workspaceId}
        providers={providers}
        catalogue={catalogue}
      />
    </div>
  );
}
