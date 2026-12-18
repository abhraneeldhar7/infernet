import type { CardWithNames } from "@/lib/services/card";

export type DashboardCard = CardWithNames & {
  usage?: { usedTokens: number };
};
