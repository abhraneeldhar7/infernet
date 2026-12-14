import type { Metadata } from "next";
import { Suspense } from "react";

import { WelcomeScreen } from "@/components/auth/welcome-screen";
import { SSOVisuals } from "@/components/auth/SSO-visuals";

export const metadata: Metadata = {
  title: "Welcome",
};

export default function WelcomePage() {
  return (
    <Suspense
    >
      <SSOVisuals />
      {/* <WelcomeScreen /> */}
    </Suspense>
  );
}
