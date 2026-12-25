import ProvidersView from "@/components/dashboard/providers/providers-view";
import { bootstrapService } from "@/lib/services/bootstrap";
import { providerService } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import { usageRangeDates } from "@/lib/usage/range";

export default async function ProvidersPage() {
  const { active_workspace } = await bootstrapService.get();
  const { from, to } = usageRangeDates({ kind: "preset", range: "7d" });

  const workspaceId = active_workspace.workspace_id;
  const [providers, catalogue, logs] = await Promise.all([
    providerService.list(workspaceId),
    providerService.catalogue(),
    usageService.logs({ workspaceId, from, to, limit: 1000 }),
  ]);

  return <ProvidersView providers={providers} catalogue={catalogue} logs={logs.items} />;
}
