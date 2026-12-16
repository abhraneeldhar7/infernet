export { cn } from "cn";

export function formatNumber(num: number): string {
  if (num === 0) return "0";
  if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M`;
  if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K`;
  return num.toString();
}
