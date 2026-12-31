import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

const LOGO_PATH = path.join(process.cwd(), "public/logos/workspace/workspace_cat.png");
let logoDataUrl: Promise<string> | null = null;

function getLogoDataUrl(): Promise<string> {
  logoDataUrl ??= readFile(LOGO_PATH).then(
    (buffer) => `data:image/png;base64,${buffer.toString("base64")}`,
  );
  return logoDataUrl;
}

const COLORS = [
  "#0a0a0a",
  "#4d31ff"
  // "#ff2d55",
  // "#ff3b30",
  // "#ff9500",
  // "#ffcc00",
  // "#34c759",
  // "#00c7be",
  // "#007aff",
  // "#5856d6",
  // "#af52de",
];

function pickColor(seed: string): string {
  let hash = 0;
  for (const char of seed) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return COLORS[hash % COLORS.length];
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  const { workspaceId } = await params;
  const background = pickColor(workspaceId);
  const logo = await getLogoDataUrl();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background,
        }}
      >
        <img
          src={logo}
          width={490}
          height={490}
          alt=""
        />
      </div>
    ),
    {
      width: 500,
      height: 500,
      headers: {
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    },
  );
}
