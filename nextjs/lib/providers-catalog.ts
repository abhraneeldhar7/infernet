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

export const providerLinks: Record<string, { url: string; label: string }> = {
  opencode: { url: "https://opencode.ai/console/account", label: "OpenCode Console" },
  nvidia: { url: "https://build.nvidia.com/settings/api-keys", label: "NVIDIA" },
  vercel: { url: "https://vercel.com/ai-gateway", label: "Vercel AI Gateway" },
  google: { url: "https://aistudio.google.com/api-keys", label: "Google AI Studio" },
  openrouter: { url: "https://openrouter.ai/workspaces/default/keys", label: "OpenRouter" },
  openai: { url: "https://platform.openai.com/api-keys", label: "OpenAI" },
  anthropic: { url: "https://platform.claude.com/keys/api-keys", label: "Anthropic" },
  kimi: { url: "https://platform.kimi.ai/console/api-keys", label: "Kimi" },
  deepseek: { url: "https://platform.deepseek.com/api_keys", label: "DeepSeek" },
};
