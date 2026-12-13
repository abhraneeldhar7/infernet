import type { Metadata } from "next";
import { Suspense } from "react";

import { SSOCallback } from "@/components/auth/sso-callback";

export const metadata: Metadata = {
  title: "Login",
};

export default function SSOCallbackPage() {
  return (
    <Suspense
    >
      <SSOCallback />
    </Suspense>
  );
}
