import type { Metadata } from "next";
import { Suspense } from "react";

import { SSOVisuals } from "@/components/auth/SSO-visuals";

export const metadata: Metadata = {
  title: "Login",
};

export default function SSOCallbackPage() {
  return (
    <Suspense
    >
      <SSOVisuals enable/>
    </Suspense>
  );
}
