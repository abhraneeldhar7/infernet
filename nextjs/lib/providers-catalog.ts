type ProviderCatalogItem = {
  consoleUrl: string;
  label: string;
  image: {
    url: string;
    light_invert: boolean;
    dark_invert: boolean;
  };
};

export const providerCatalog = {
  opencode: {
    consoleUrl: "https://opencode.ai/console/account",
    label: "OpenCode Console",
    image: { url: "/logos/providers/opencode.png", light_invert: false, dark_invert: true },
  },
  nvidia: {
    consoleUrl: "https://build.nvidia.com/settings/api-keys",
    label: "NVIDIA",
    image: { url: "/logos/providers/nvidia.png", light_invert: false, dark_invert: false },
  },
  vercel: {
    consoleUrl: "https://vercel.com/ai-gateway",
    label: "Vercel AI Gateway",
    image: { url: "/logos/providers/vercel.png", light_invert: true, dark_invert: false },
  },
  google: {
    consoleUrl: "https://aistudio.google.com/api-keys",
    label: "Google AI Studio",
    image: { url: "/logos/providers/google.png", light_invert: false, dark_invert: false },
  },
  openrouter: {
    consoleUrl: "https://openrouter.ai/workspaces/default/keys",
    label: "OpenRouter",
    image: { url: "/logos/providers/openrouter.png", light_invert: true, dark_invert: false },
  },
  openai: {
    consoleUrl: "https://platform.openai.com/api-keys",
    label: "OpenAI",
    image: { url: "/logos/providers/openai.png", light_invert: false, dark_invert: true },
  },
  anthropic: {
    consoleUrl: "https://platform.claude.com/keys/api-keys",
    label: "Anthropic",
    image: { url: "/logos/providers/claude.png", light_invert: false, dark_invert: false },
  },
  kimi: {
    consoleUrl: "https://platform.kimi.ai/console/api-keys",
    label: "Kimi",
    image: { url: "/logos/providers/kimi.png", light_invert: false, dark_invert: false },
  },
  deepseek: {
    consoleUrl: "https://platform.deepseek.com/api_keys",
    label: "DeepSeek",
    image: { url: "/logos/providers/deepseek.png", light_invert: false, dark_invert: false },
  },
} satisfies Record<string, ProviderCatalogItem>;

export type ProviderCatalogKey = keyof typeof providerCatalog;
