import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { MailIcon } from "lucide-react";

import RibbonEntityPopover from "@/components/tabs/ribbon-entity-popover";
import RibbonCommand from "@/components/tabs/ribbon-command";
import UserPopover from "@/components/ui/user-popover";
import type { RibbonEntity, EntityKind } from "@/components/tabs/ribbon-entity-popover";
import { Button } from "../ui/button";
import { AppLogo } from "../appLogo";
import { Skeleton } from "../ui/skeleton";

export type { RibbonEntity, EntityKind };

type ScreenRibbonProps = {
  entityKind: EntityKind;
  entitySelector?: ReactNode;
  activeEntityId?: string;
  entities?: RibbonEntity[];
  activeEntity?: RibbonEntity | null;
};

export function EntitySelectorSkeleton() {
  return <div className="p-1">
    <Skeleton className="h-8 w-36" />
  </div>
}


export default function ScreenRibbon({
  entityKind,
  entitySelector,
  activeEntityId,
  entities,
  activeEntity,
}: ScreenRibbonProps) {
  return (
    <div className="w-full flex items-center justify-between px-3 py-2.5 border-b bg-background">
      <div className="flex items-center gap-2.5 md:gap-3">
        <Link href={"/dashboard"} className="w-fit">
          <AppLogo className="w-8" />
        </Link>

        <span className="leading-none font-bold text-muted-foreground">/</span>

        {entitySelector ? (
          <Suspense fallback={<EntitySelectorSkeleton />}>
            {entitySelector}
          </Suspense>
        ) : (
          <RibbonEntityPopover
            activeEntityId={activeEntityId}
            entityKind={entityKind}
            entities={entities}
            activeEntity={activeEntity}
          />
        )}
      </div>

      <div className="flex items-center gap-3">
        <RibbonCommand />
        <Link href="/dashboard/inbox">
          <Button variant="secondary" size="icon-sm"><MailIcon /></Button>
        </Link>
        <UserPopover />
      </div>
    </div>
  );
}
