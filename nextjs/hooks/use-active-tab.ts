"use client";

/**
 * keeps the active dashboard tab in the url.
 * the param is the source of truth, so a refresh lands on the same tab
 * and the tab can be linked to directly.
 */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

export const DASHBOARD_TABS = [
  { key: "overview", label: "Overview", path: "/dashboard" },
  { key: "pools", label: "Pools", path: "/dashboard/pools" },
  { key: "usage", label: "Usage", path: "/dashboard/usage" },
  { key: "logs", label: "Logs", path: "/dashboard/logs" },
  { key: "settings", label: "Settings", path: "/dashboard/settings" },
] as const;

export type DashboardTabKey = (typeof DASHBOARD_TABS)[number]["key"];

const FALLBACK_TAB: DashboardTabKey = "overview";

function tabFromPath(pathname: string | null): DashboardTabKey {
  const match = DASHBOARD_TABS.find((tab) => tab.path === pathname);
  return match?.key ?? FALLBACK_TAB;
}

export function useActiveTab() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const requested = searchParams.get("tab") as DashboardTabKey | null;
  const activeTab: DashboardTabKey =
    requested && DASHBOARD_TABS.some((tab) => tab.key === requested)
      ? requested
      : tabFromPath(pathname);

  const setActiveTab = useCallback(
    (key: DashboardTabKey) => {
      const tab = DASHBOARD_TABS.find((item) => item.key === key);
      if (!tab) return;
      router.push(tab.path);
    },
    [router],
  );

  return { activeTab, setActiveTab, tabs: DASHBOARD_TABS };
}
