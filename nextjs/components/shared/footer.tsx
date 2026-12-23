import React from "react";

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

export function FooterLogo() {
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

export default FooterLogo;
