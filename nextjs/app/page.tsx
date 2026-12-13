import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AppLogo } from "@/components/appLogo";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-start gap-6 px-5 text-center">
      <div className="flex max-w-lg flex-col gap-3">
        <div>
          <AppLogo />
        </div>
        <h1 className="text-2xl font-semibold">Infernet</h1>
        <p className="text-muted-foreground">
          Connect your provider keys once, then point any app at a single endpoint.
        </p>
      </div>
      <Link href="/login" className={cn(buttonVariants())}>
        Get started
      </Link>
    </main>
  );
}
