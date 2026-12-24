import Link from "next/link";

import { Button } from "@/components/ui/button";
import { APP_HOME_ROUTE } from "@/lib/redirect";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-5">
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="text-sm text-muted-foreground">Page not found</p>
        <Link href={APP_HOME_ROUTE}>
          <Button size="sm">Go home</Button>
        </Link>
      </div>
    </div>
  );
}
