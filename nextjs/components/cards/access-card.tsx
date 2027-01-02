import { cn } from "cn";
import Image from "next/image";
import { CircularProgress } from "@/components/ui/circular-progress";
import { formatNumber } from "@/lib/utils";
import type { CardSummary } from "@/lib/services/card";

type AccessCardData = Pick<
  CardSummary,
  "name" | "mode" | "fixed_model_ids" | "token_limit"
> & {
  model_name?: string | null;
  used_tokens?: number | null;
};

export interface AccessCardProps {
  card: AccessCardData;
  className?: string;
}

export default function AccessCard({
  card,
  className,
}: AccessCardProps) {
  const providerModel =
    card.mode === "fixed"
      ? card.model_name || (card.fixed_model_ids.length > 0 ? card.fixed_model_ids.join(", ") : "Fixed model")
      : card.mode === "free"
        ? "Free models"
        : "Auto";
  const usedTokens = card.used_tokens ?? 0;
  const tokenLimit = card.token_limit;
  const tokenText =
    tokenLimit === null
      ? ""
      : `${formatNumber(usedTokens)}/${formatNumber(tokenLimit)}`;
  const progress =
    tokenLimit !== null && tokenLimit > 0
      ? Math.min(100, Math.max(0, (usedTokens / tokenLimit) * 100))
      : 0;

  return (
    <div className={cn("@container rounded-[8px] md:rounded-[12px] aspect-[1.7/1] bg-[#101010] relative overflow-hidden cursor-pointer select-none", className)}>
      <div className="h-[150%] w-[20%] blur-[80px] bg-[white] absolute -right-5 top-[50%] translate-y-[-50%] rotate-[10deg] rounded-[50%]" />
      <div className="z-[2] text-[white] w-full h-full p-[3%] flex flex-col">
        <div className="flex items-center gap-[3%]">
          <Image
            src="/logos/infernet_logo_light_transparent_trimmed.png"
            className="w-[6.2%] aspect-square object-cover"
            alt=""
            height={100}
            width={100}
          />
          <p className="text-[4.4cqw]" />
        </div>
        <div className="flex-1 w-full pt-[10cqw]">
          <div className="px-1 space-y-[1cqw]">
            <h4 className="text-[8cqw] truncate leading-[1.4em] text-[white]">{card.name}</h4>
            <div>
              <p className="text-[3.4cqw] font-[300] text-[white]/80">
                {providerModel}
              </p>
            </div>
          </div>
        </div>
        {tokenLimit !== null && (
          <div className="flex justify-end items-center gap-2">
            <p className="leading-none text-[3.2cqw]">{tokenText}</p>
            <CircularProgress value={progress} className="w-[4.5cqw] aspect-square" strokeWidth={15} />
          </div>
        )}
      </div>
    </div>
  );
}
