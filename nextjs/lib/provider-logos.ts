type ProviderLogo = {
  src: string;
  invert: boolean;
};

export const providerLogos = {
  openai: { src: "/logos/providers/openai.png", invert: false },
  anthropic: { src: "/logos/providers/claude.png", invert: false },
  google: { src: "/logos/providers/google.png", invert: false },
  deepseek: { src: "/logos/providers/deepseek.png", invert: false },
  openrouter: { src: "/logos/providers/openrouter.png", invert: true },
  kimi: { src: "/logos/providers/kimi.png", invert: false },
  vercel: { src: "/logos/providers/vercel.png", invert: true },
  nvidia: { src: "/logos/providers/nvidia.png", invert: false },
  opencode: { src: "/logos/providers/opencode.png", invert: false },
} satisfies Record<string, ProviderLogo>;

export type ProviderLogoKey = keyof typeof providerLogos;
