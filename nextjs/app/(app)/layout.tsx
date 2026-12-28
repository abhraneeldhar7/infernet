import { DashboardProvider } from "@/components/context/dashboard-provider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <DashboardProvider>{children}</DashboardProvider>;
}
