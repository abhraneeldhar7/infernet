type ProviderLogo = {
  src: string;
  light_invert: boolean;
  dark_invert: boolean;
};

export const providerLogos = {
  openai: { src: "/logos/providers/openai.png", light_invert: false, dark_invert: true },
  anthropic: { src: "/logos/providers/claude.png", light_invert: false, dark_invert: false },
  google: { src: "/logos/providers/google.png", light_invert: false, dark_invert: false },
  deepseek: { src: "/logos/providers/deepseek.png", light_invert: false, dark_invert: false },
  openrouter: { src: "/logos/providers/openrouter.png", light_invert: true, dark_invert: false },
  kimi: { src: "/logos/providers/kimi.png", light_invert: false, dark_invert: false },
  vercel: { src: "/logos/providers/vercel.png", light_invert: true, dark_invert: false },
  nvidia: { src: "/logos/providers/nvidia.png", light_invert: false, dark_invert: false },
  opencode: { src: "/logos/providers/opencode.png", light_invert: false, dark_invert: true },
} satisfies Record<string, ProviderLogo>;

export type ProviderLogoKey = keyof typeof providerLogos;
