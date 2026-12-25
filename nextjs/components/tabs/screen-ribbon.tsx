import Image from "next/image";

import RibbonEntityPopover from "@/components/tabs/ribbon-entity-popover";
import RibbonCommand from "@/components/tabs/ribbon-command";
import UserPopover from "@/components/ui/user-popover";
import type { RibbonEntity, EntityKind } from "@/components/tabs/ribbon-entity-popover";
import { Button } from "../ui/button";
import { MailIcon } from "lucide-react";
import Link from "next/link";

export type { RibbonEntity, EntityKind };

type ScreenRibbonProps = {
  activeEntityId?: string;
  entityKind: EntityKind;
  entities?: RibbonEntity[];
  activeEntity?: RibbonEntity | null;
};

export default function ScreenRibbon({
  activeEntityId,
  entityKind,
  entities,
  activeEntity,
}: ScreenRibbonProps) {
  return (
    <div className="w-full flex items-center justify-between px-3 py-2.5 border-b bg-background">
      <div className="flex items-center gap-2.5 md:gap-3">
        <Image src="/logos/infernet_logo_dark_transparent_trimmed.png" className="h-[25px] w-[25px] dark:hidden block object-cover" alt="" height={100} width={100} />
        <Image src="/logos/infernet_logo_light_transparent_trimmed.png" className="h-[25px] w-[25px] hidden dark:block object-cover" alt="" height={100} width={100} />

        <span className="leading-none font-bold text-muted-foreground">/</span>

        <RibbonEntityPopover
          activeEntityId={activeEntityId}
          entityKind={entityKind}
          entities={entities}
          activeEntity={activeEntity}
        />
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
