import Link from "next/link";

import { Button } from "@/components/ui/button";
import { AppLogo } from "@/components/shared/app-logo";

export default function Home() {
  return (
    <div className="flex flex-col gap-5 items-center justify-center h-screen">

      <AppLogo className="w-20"/>
      <Link href="/login" className="w-fit">
        <Button>
          Get started
        </Button>
      </Link>
    </div>
  );
}
