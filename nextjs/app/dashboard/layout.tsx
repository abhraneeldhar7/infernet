"use client";

import { Spinner } from "@/components/ui/spinner";
import ScreenRibbon from "@/components/tabs/screen-ribbon";
import ScreenTabs from "@/components/tabs/screen-tabs";
import { UserProvider, useUser } from "@/components/providers/user-provider";
import { WorkspaceProvider, useWorkspaces } from "@/components/providers/workspace-provider";

function DashboardGate({ children }: { children: React.ReactNode }) {
    const { loading: userLoading, error: userError } = useUser();
    const { loading: workspaceLoading, error: workspaceError } = useWorkspaces();

    if (userLoading || workspaceLoading) {
        return (
            <div className="flex flex-1 items-center justify-center">
                <Spinner className="size-5 text-muted-foreground" />
            </div>
        );
    }

    if (userError || workspaceError) {
        return (
            <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
                {userError ?? workspaceError}
            </div>
        );
    }

    return <>{children}</>;
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return (
        <UserProvider>
            <WorkspaceProvider>
                <div className="relative">
                    <div className="z-5 fixed w-full top-0 left-0 flex flex-col">
                        <ScreenRibbon />
                        <ScreenTabs />
                    </div>

                    <div className="py-28 md:py-30 px-3 md:px-5">
                        <DashboardGate>{children}</DashboardGate>
                    </div>
                </div>
            </WorkspaceProvider>
        </UserProvider>
    );
}
