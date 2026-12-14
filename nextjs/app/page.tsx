import Link from "next/link";

import { Button } from "@/components/ui/button";
import { AppLogo } from "@/components/appLogo";

export default function Home() {
  return (
    <div className="flex items-center justify-center h-screen">
      <Link href="/login" className="w-fit">
        <Button>
          Get started
        </Button>
      </Link>
    </div>
  );
}
