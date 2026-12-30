import React from "react";
import { AppLogo } from "@/components/shared/app-logo";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const LETTERS: Record<string, number[][]> = {
  i: [
    [1],
    [0],
    [1],
    [1],
    [1],
    [1],
  ],
  n: [
    [0, 0, 0, 0],
    [1, 1, 1, 0],
    [1, 0, 0, 1],
    [1, 0, 0, 1],
    [1, 0, 0, 1],
    [1, 0, 0, 1],
  ],
  f: [
    [0, 1, 1, 1],
    [0, 1, 0, 0],
    [1, 1, 1, 0],
    [0, 1, 0, 0],
    [0, 1, 0, 0],
    [0, 1, 0, 0],
  ],
  e: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [1, 0, 0, 1],
    [1, 1, 1, 1],
    [1, 0, 0, 0],
    [1, 1, 1, 1],
  ],
  r: [
    [0, 0, 0, 0],
    [1, 0, 1, 1],
    [0, 1, 0, 0],
    [0, 1, 0, 0],
    [0, 1, 0, 0],
    [0, 1, 0, 0],
  ],
  t: [
    [0, 1, 0, 0],
    [1, 1, 1, 0],
    [0, 1, 0, 0],
    [0, 1, 0, 0],
    [0, 1, 0, 1],
    [0, 1, 1, 0],
  ],
};

const WORD = "infernet";
const MOBILE_WORD = "infer";

const wordUnits = (word: string) =>
  word.split("").reduce((sum, char) => sum + LETTERS[char][0].length, 0) + (word.length - 1);

const MOBILE_UNITS = wordUnits(MOBILE_WORD);
const DESKTOP_UNITS = wordUnits(WORD);

const isFilled = (grid: number[][], r: number, c: number) =>
  r >= 0 && r < grid.length && c >= 0 && c < grid[0].length && grid[r][c] === 1;

const HATCH_STYLE: React.CSSProperties = {
  backgroundImage:
    "repeating-linear-gradient(-45deg, var(--border) 0px, var(--border) 1px, transparent 1px, transparent 5px)",
};

function FooterLogo() {
  return (
    <div className="w-full [container-type:inline-size]">
      <div
        className="flex w-full flex-row items-start select-none gap-[var(--logo-unit)] md:gap-[var(--logo-unit-md)]"
        style={
          {
            "--logo-unit": `calc(100cqw / ${MOBILE_UNITS})`,
            "--logo-unit-md": `calc(100cqw / ${DESKTOP_UNITS})`,
          } as React.CSSProperties
        }
        aria-label={WORD}
        role="img"
      >
        {WORD.split("").map((char, charIndex) => {
          const grid = LETTERS[char];
          return (
            <div
              key={`${char}-${charIndex}`}
              className={
                charIndex < MOBILE_WORD.length
                  ? "flex flex-col"
                  : "hidden flex-col md:flex"
              }
            >
              {grid.map((row, r) => (
                <div key={r} className="flex flex-row">
                  {row.map((cell, c) => {
                    const filled = cell === 1;

                    if (!filled) {
                      return (
                        <div
                          key={c}
                          className="bg-transparent h-[var(--logo-unit)] w-[var(--logo-unit)] md:h-[var(--logo-unit-md)] md:w-[var(--logo-unit-md)]"
                        />
                      );
                    }

                    const top = !isFilled(grid, r - 1, c);
                    const right = !isFilled(grid, r, c + 1);
                    const bottom = !isFilled(grid, r + 1, c);
                    const left = !isFilled(grid, r, c - 1);

                    const tlAnchor =
                      (top && left) ||
                      (!top && !left && !isFilled(grid, r - 1, c - 1));
                    const trAnchor =
                      (top && right) ||
                      (!top && !right && !isFilled(grid, r - 1, c + 1));
                    const blAnchor =
                      (bottom && left) ||
                      (!bottom && !left && !isFilled(grid, r + 1, c - 1));
                    const brAnchor =
                      (bottom && right) ||
                      (!bottom && !right && !isFilled(grid, r + 1, c + 1));

                    const anchorClass =
                      "pointer-events-none absolute z-10 h-[4px] w-[4px] border border-[var(--border)] bg-[var(--background)]";

                    return (
                      <div
                        key={c}
                        className={[
                          "relative box-border h-[var(--logo-unit)] w-[var(--logo-unit)] md:h-[var(--logo-unit-md)] md:w-[var(--logo-unit-md)]",
                          top && "border-t border-t-[var(--border)]",
                          right && "border-r border-r-[var(--border)]",
                          bottom && "border-b border-b-[var(--border)]",
                          left && "border-l border-l-[var(--border)]",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        style={HATCH_STYLE}
                      >
                        {tlAnchor && (
                          <span className={`${anchorClass} -top-[2px] -left-[2px]`} />
                        )}
                        {trAnchor && (
                          <span className={`${anchorClass} -top-[2px] -right-[2px]`} />
                        )}
                        {blAnchor && (
                          <span className={`${anchorClass} -bottom-[2px] -left-[2px]`} />
                        )}
                        {brAnchor && (
                          <span className={`${anchorClass} -bottom-[2px] -right-[2px]`} />
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}


function GoodLink({ href, target, children }: { href: string, target?: string, children: React.ReactNode }) {
  return (<Link className="relative group w-fit text-muted-foreground" target={target} href={href}>
    {children}
    <div className="h-[1px] w-0 transition-all group-hover:w-full absolute left-0 bottom-0 duration-fast flex">
      <div className="h-full flex-0 transition-all duration-fast group-active:flex-1" />
      <div className="h-full flex-1 bg-foreground/50 transition-all duration-fast group-active:flex-0" />
    </div>
  </Link>)
}

export function Footer() {
  return (
    <div className="px-5 mt-20 md:mt-30 w-full flex flex-col">

      <div className="flex w-full justify-between items-start md:flex-row flex-col gap-15">

        <div className="flex-1 flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <AppLogo className="w-8" /> <p>Antkin studios</p>
          </div>
          <p className="text-muted-foreground">De-bloating and self-owning software</p>
        </div>

        <div className="w-full max-w-[1000px] grid grid-cols-2 md:flex justify-between gap-y-10">

          <div className="w-fit flex flex-col gap-1">
            <p className="font-medium">Group</p>
            <GoodLink href="">Contact us</GoodLink>
            <GoodLink href="">Contact us</GoodLink>
            <GoodLink href="">Contact us</GoodLink>
          </div>
          <div className="w-fit flex flex-col gap-1">
            <p className="font-medium">Group</p>
            <GoodLink href="">Contact us</GoodLink>
            <GoodLink href="">Contact us</GoodLink>
            <GoodLink href="">Contact us</GoodLink>
          </div>
          <div className="w-fit flex flex-col gap-1">
            <p className="font-medium">Group</p>
            <GoodLink href="">Contact us</GoodLink>
            <GoodLink href="">Contact us</GoodLink>
            <GoodLink href="">Contact us</GoodLink>
          </div>
          <div className="w-fit flex flex-col gap-1">
            <p className="font-medium">Group</p>
            <GoodLink href="">Contact us</GoodLink>
            <GoodLink href="">Contact us</GoodLink>
            <GoodLink href="">Contact us</GoodLink>
          </div>

        </div>

        <div className="flex-1 flex justify-end w-full">
          {/* <Button>
            Join Infernet
          </Button> */}
        </div>

      </div>

      <div className="mt-10 md:mt-20 mx-auto max-w-[1000px] flex justify-center overflow-hidden w-full">
        <FooterLogo />
      </div>
    </div>
  )
}