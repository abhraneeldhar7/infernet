import type { Metadata } from "next";

import { SSOVisuals } from "@/components/auth/SSO-visuals";

export const metadata: Metadata = {
  title: "Login",
};

export default function SSOCallbackPage() {
  return (
    <SSOVisuals enable />
  );
}
