import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { MailIcon } from "lucide-react";
import { useDashboard } from "@/components/context/dashboard-provider";
import { Skeleton } from "@/components/ui/skeleton";

import RibbonEntityPopover from "@/components/layout/ribbon-entity-popover";
import RibbonCommand from "@/components/layout/ribbon-command";
import UserMenu from "@/components/layout/user-menu";
import { AppLogo } from "@/components/shared/app-logo";
import { Button } from "@/components/ui/button";
import { WorkspaceLogo } from "@/components/ui/workspace-logo";
import type { RibbonEntity, EntityKind } from "@/components/layout/ribbon-entity-popover";

export type { RibbonEntity, EntityKind };

type ScreenRibbonProps = {
  entityKind?: EntityKind;
  entitySelector?: ReactNode;
  activeEntityId?: string;
  entities?: RibbonEntity[];
  activeEntity?: RibbonEntity | null;
  title?: string;
};

export function EntitySelectorSkeleton() {
  return <div className="p-1">
    <Skeleton className="h-8 w-36" />
  </div>;
}


export default function ScreenRibbon({
  entityKind,
  entitySelector,
  activeEntityId,
  entities,
  activeEntity,
  title,
}: ScreenRibbonProps) {
  const { activeWorkspace } = useDashboard();
  const showWorkspaceLogo =
    title !== undefined || entityKind === "card" || entityKind === "provider";

  return (
    <div className="w-full flex items-center justify-between px-3 py-2.5 border-b bg-background">
      <div className="flex items-center gap-2.5 md:gap-3">
        <Link href={"/dashboard"} className="w-fit" prefetch="prefetch">
          {showWorkspaceLogo ? (
            activeWorkspace ? (
              <WorkspaceLogo
                workspaceId={activeWorkspace.workspace_id}
                logoUrl={activeWorkspace.logo_url}
              />
            ) : (
              <Skeleton className="size-8" />
            )
          ) : (
            <AppLogo className="w-8" />
          )}
        </Link>

        <span className="leading-none font-bold text-muted-foreground">/</span>

        {title !== undefined ? (
          <p className="text-sm leading-none">{title}</p>
        ) : entitySelector ? (
          <Suspense fallback={<EntitySelectorSkeleton />}>
            {entitySelector}
          </Suspense>
        ) : entityKind ? (
          <RibbonEntityPopover
            activeEntityId={activeEntityId}
            entityKind={entityKind}
            entities={entities}
            activeEntity={activeEntity}
          />
        ) : null}
      </div>

      <div className="flex items-center gap-3">
        <RibbonCommand />
        <Link href="/dashboard/inbox">
          <Button variant="secondary" size="icon-sm"><MailIcon /></Button>
        </Link>
        <UserMenu />
      </div>
    </div>
  );
}
