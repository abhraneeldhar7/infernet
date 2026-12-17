"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback } from "react";

export type ScreenTab = {
  label: string;
  href: string;
};

export function useActiveTab(tabs: ScreenTab[]) {
  const router = useRouter();
  const pathname = usePathname();

  const activeTab = tabs.find((tab) => tab.href === pathname) ?? tabs[0] ?? null;

  const setActiveTab = useCallback(
    (tab: ScreenTab) => {
      router.push(tab.href);
    },
    [router],
  );

  return { activeTab, setActiveTab };
}
