"use client";

import { useState } from "react";

import CreateWorkspaceDialog from "@/components/dialogs/create-workspace-dialog";
import { useWorkspaces } from "@/components/providers/workspace-provider";
import { type RibbonEntity } from "@/components/tabs/screen-ribbon";

import ScreenRibbon from "./screen-ribbon";

export default function WorkspaceRibbon() {
    const { activeWorkspace, availableWorkspaces, loading, setActiveWorkspace } = useWorkspaces();
    const [createOpen, setCreateOpen] = useState(false);

    const activeEntity: RibbonEntity | null = activeWorkspace
        ? { id: activeWorkspace.workspace_id, name: activeWorkspace.name }
        : null;
    const entities: RibbonEntity[] = availableWorkspaces.map((workspace) => ({
        id: workspace.workspace_id,
        name: workspace.name,
    }));

    const handleSelectEntity = (entity: RibbonEntity) => {
        const workspace = availableWorkspaces.find((item) => item.workspace_id === entity.id);
        if (workspace) {
            setActiveWorkspace(workspace);
        }
    };

    return (
        <>
            <ScreenRibbon
                activeEntity={activeEntity}
                entities={entities}
                onSelectEntity={handleSelectEntity}
                loading={loading}
                createLabel="Create workspace"
                onCreate={() => setCreateOpen(true)}
            />
            <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
        </>
    );
}
