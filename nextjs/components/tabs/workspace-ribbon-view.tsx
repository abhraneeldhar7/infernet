"use client";

import { useState } from "react";

import CreateWorkspaceDialog from "@/components/dialogs/create-workspace-dialog";
import { type RibbonEntity } from "@/components/tabs/screen-ribbon";
import type { User, Workspace } from "@/lib/schema";

import ScreenRibbon from "./screen-ribbon";

export default function WorkspaceRibbonView({
    user,
    activeWorkspace,
    workspaces,
}: {
    user: User | null;
    activeWorkspace: Workspace | null;
    workspaces: Workspace[];
}) {
    const [createOpen, setCreateOpen] = useState(false);

    const activeEntity: RibbonEntity | null = activeWorkspace
        ? { id: activeWorkspace.workspace_id, name: activeWorkspace.name }
        : null;
    const entities: RibbonEntity[] = workspaces.map((workspace) => ({
        id: workspace.workspace_id,
        name: workspace.name,
    }));

    return (
        <>
            <ScreenRibbon
                activeEntity={activeEntity}
                entities={entities}
                user={user}
                entityKind="workspace"
                createLabel="Create workspace"
                onCreate={() => setCreateOpen(true)}
            />
            <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
        </>
    );
}
