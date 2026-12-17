import { getShellData } from "@/features/workspaces/queries";

import WorkspaceRibbonView from "./workspace-ribbon-view";

export default async function WorkspaceRibbon() {
    const { user, activeWorkspace, workspaces } = await getShellData();

    return (
        <WorkspaceRibbonView
            user={user}
            activeWorkspace={activeWorkspace}
            workspaces={workspaces}
        />
    );
}
