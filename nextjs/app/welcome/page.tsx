import type { Metadata } from "next";
import { Suspense } from "react";

import { WelcomeScreen } from "@/components/auth/welcome-screen";

export const metadata: Metadata = {
  title: "Welcome",
};

export default function WelcomePage() {
  return (
    <Suspense
    >
      <WelcomeScreen />
    </Suspense>
  );
}
