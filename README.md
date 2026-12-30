<div style="display: flex; gap: 10px;">
  <img src="./nextjs/public/logos/infernet_logo_light_transparent.png" alt="Infernet logo" width="50" height="50" />
  <h1>Infernet</h1>
</div>

![Infernet Footer](/assets/infernet_footer.png)

Use the millions of tokens, free and paid, wasted every month.

Infernet is a free and open-source AI token orchestrator. Your AI tokens are scattered across providers, accounts, and subscriptions. Infernet connects them once and lets you universally use every last drop from the apps you already love.

It is the missing layer between the AI accounts you already pay for or collect free credits on, and the apps and agents that consume tokens. Instead of juggling keys, quotas, and disconnected dashboards, you connect your provider accounts once and point every app at a single endpoint.

## The Problem

AI credits are everywhere and nowhere.

- Big providers hand out free tokens every month.
- Paid plans sit partially unused.
- Free tiers expire while you are using a different app.
- Each app asks for its own provider key, its own model setup, and its own configuration.
- You cannot easily see which app is burning through which provider, which model, or how much money.
- When one provider runs out, the app simply fails instead of using another account you already have.

Most people are paying for capacity they do not use while hitting limits on accounts that still have headroom.

## The Solution

Infernet gives you one place to connect your AI providers and one universal way to use them.

1. Connect the AI provider accounts you already have. Infernet verifies the key, stores it securely, and keeps it private.
2. Create access cards. Each card is a scoped virtual key you hand to an app, with its own allowed providers, routing mode, and optional token limit.
3. Point apps at Infernet. Apps send requests to one endpoint, including existing tools that support custom API keys or custom OpenAI-compatible endpoints.
4. Let Infernet route. If one provider runs out, is rate limited, errors, or does not fit the request context, Infernet transparently tries the next available option.
5. Track everything. Every request is metered and costed so you can see token usage and spend across cards, providers, models, and apps.

The result is a single control plane for all of your AI capacity. Use free tokens first. Fall back to paid accounts automatically. See every drop.

## What Makes It Different

### Tokens Are a Pool, Not a Single Account

Most tools assume you have one provider and one key. Infernet treats every account you own as one pool. A request does not care where it is served from. It cares that it succeeds.

### Free Before Paid

When a card is in free mode, Infernet only routes to models that cost nothing. In automatic mode, free models are preferred before paid ones. Your unused free credits get exhausted before your wallet does.

### Access Cards Instead of Raw Keys

You do not hand apps your real provider keys. You create an access card for each app. A card can be paused, limited, repointed, or revoked without touching your provider accounts. Resetting a card key instantly revokes the old one.

### Provider-Agnostic by Design

Models are never standalone. A model is always a provider-and-model pair. Infernet understands that the same model can come from different accounts and routes around outages and quota exhaustion.

### Seamless Wherever Possible

The goal is to make this feel invisible. Existing apps should work by pasting a card key or pointing at the Infernet endpoint. Apps built for Infernet should connect with one sign-in. Agents should be able to connect themselves with a guided flow.

### Open and Private

Infernet is open source. It is your data and your keys. Zero telemetry.

## How It Works

### For the User

Connect your provider accounts, create a card for each app, and copy the card key into the app. From then on, Infernet sits in the middle of every request. Usage appears on your dashboard as it happens.

You get a workspace that holds:

- Your connected provider accounts
- Your access cards
- Your usage history and costs
- Your workspace members and permissions
- Your inbox for alerts and notifications

You can be part of more than one workspace, switch between them, and share a workspace with other people when you want to pool capacity together.

### For the App

Point the app at Infernet with a card key. Infernet speaks the OpenAI-compatible chat interface, including streaming and non-streaming responses. The app does not need to know which provider served the call. From the app's point of view, it is talking to one normal model endpoint.

Different routing modes let you decide how much control the app has:

- Automatic mode: lets the user pick a model if they want, otherwise Infernet picks the best available option across allowed providers, preferring free models first and falling back when a provider fails.
- Free mode: only zero-cost models are used, so a card can never spend paid credits.
- Fixed mode: pins the card to one specific model and provider.

Infernet estimates how much context a request needs and skips models whose context window is too small. If a provider rejects a request in a recoverable way, such as an expired quota, invalid key, rate limit, or server error, Infernet moves on to the next target.

### Usage and Costs

Every request through Infernet produces a usage record: which card made it, which provider served it, which model was used, how many tokens were consumed, how long it took, whether it streamed, and whether it succeeded, failed, or was aborted.

Costs are calculated from the model catalogue's pricing when the provider does not report a cost directly. When a provider does report the cost, that reported value is used. If a model has no price information, it is recorded as unpriced rather than treated as an error.

This gives you answers to questions like:

- Which card is spending the most?
- How much did each provider cost this month?
- Which apps are used most?
- What are my error rates?
- How much free capacity is left?

### Limits and Control

Card limits let you cap how much a card can consume over a day, a month, or forever. Cards can be paused instantly. Owners and admins control workspace access through roles. You can leave a workspace, burn selected data, or delete a workspace and its data.

### Alerts and Inbox

Notifications and alerts arrive in an inbox, scoped either to you or to a workspace. Agent and provider events, quota problems, and important notices show up there and are delivered in markdown.

## Supported Providers

Infernet connects provider accounts that expose an OpenAI-compatible API. Currently supported:

- OpenCode
- NVIDIA
- Google AI Studio
- OpenRouter
- Anthropic
- OpenAI
- Vercel AI Gateway
- Kimi
- DeepSeek

More providers and direct OAuth connections are on the roadmap.

## Who It Is For

- Developers who use multiple AI coding assistants, chat apps, and agents and want one key for all of them.
- People with free monthly credits across several providers who want to actually use them before they expire.
- Users who want to route apps through their own accounts instead of paying for another subscription.
- Teams that want to share a pool of AI capacity with roles, limits, and visibility.
- Builders making AI apps who want one integration that works across any provider their users connect.

## Use Cases

- Point a coding assistant at Infernet and let it use whichever connected provider has capacity.
- Give a mobile AI chat app a card so it can use your pooled models.
- Cap a side project card at a daily token limit so it never runs away.
- Compare what each app costs across models and providers.
- Keep a free-only card for experiments that should never spend money.
- Pool provider accounts in a shared workspace and manage who can use what.

## Current Progress

Infernet is under active development. The core loop works today.

### Available Now

- Sign up and sign in.
- Guided onboarding: set up your profile, connect a provider, and create your first card.
- Personal workspaces with roles and permissions for members.
- Connect, verify, rename, enable, disable, rotate, disconnect, and delete provider accounts.
- Unified model catalogue with context limits, capabilities, modalities, and pricing, refreshed daily.
- Access card management: create, edit, pause, reset key, and delete.
- Routing modes: automatic, free-only, and fixed.
- OpenAI-compatible chat endpoint with streaming, non-streaming, and automatic fallback.
- Public model catalogue compatible with OpenAI clients.
- Usage logging with token counts, cost calculation, provider-reported costs, status, latency, and streaming details.
- Dashboard with usage charts, recent requests, recent inbox, and cards.
- Dedicated usage screens for the workspace, each card, and each provider.
- Card and provider overview and settings pages.
- Inbox with user and workspace scopes, markdown content, and read state.
- Daily model and price catalogue refresh.
- Light and dark themes.

### In Progress or Partial

- Token limits are configurable and shown, and usage is aggregated against them, but the gateway does not yet block requests after a limit is reached.
- The usage screen has basic filtering and range selection; advanced multi-filter chips, export, and reload controls are not complete.
- Inbox items exist and are displayed, but automatic alert generation for quota and provider failures is not complete.
- Provider connections support API keys only; OAuth account connections are not yet available.

### Not Built Yet

- Anthropic-compatible endpoint for tools such as Claude Code.
- Per-card model lists that only show what a card is allowed to use.
- Model aliases and normalization for apps and agents.
- App registry, app-to-card connections, and "connect with Infernet" flows.
- MCP server and agent-guided onboarding.
- Workspace slug routes and workspace creation flow.
- Public model explorer.
- Landing page.
- Advanced usage analytics and exports.
- Automated tests.

## Roadmap

### Phase 1: Gateway and Usage

- Enforce token limits at request time for daily, monthly, and forever windows.
- Add an Anthropic-compatible messages endpoint so tools like Claude Code can connect directly.
- Make model listings work per card so apps see only allowed models with their context and output limits.
- Add model aliases such as a default automatic model name.
- Add aggregated usage summaries for faster charts and totals.
- Add advanced usage filters, removable filter chips, range selection, export to CSV and JSON, and reload.
- Generate inbox alerts for provider quota exhaustion, invalid keys, rate limits, and failed requests.
- Improve caching and performance for larger accounts.

### Phase 2: Seamless Connections

- Add OAuth connections for providers so users can attach accounts with a sign-in instead of pasting keys.
- Add more providers, including OAuth-based providers such as ChatGPT.
- Provide copyable configuration snippets for existing tools and agents, including MCP guides.
- Run an MCP server that lets agents connect to Infernet, authenticate, connect providers, and create cards on a user's behalf.
- Add an app registry where workspaces can list apps and link apps to cards.
- Support "connect with Infernet" OAuth for apps built with Infernet, alongside manual card key entry.
- Define a consistent model and provider selection flow for both premade apps and Infernet-compatible apps.
- Show spending per app, per model, and per provider.

### Phase 3: Navigation and Workspace Experience

- Move to workspace slug routes instead of a single dashboard path, with reserved name protection.
- Add a workspace selection and creation flow, including a fallback route that lets users pick or create a workspace.
- Add workspace creation from the app shell.
- Improve the command palette and entity switcher.
- Add a guided connect flow similar to OpenCode for managing provider accounts.
- Add a public models explorer page.
- Finish empty states and remaining design passes.

### Phase 4: Product and Maturity

- Build the landing page with the product story, quick guide, and open-source positioning.
- Add a full notification and alert center.
- Add automated tests for routing, pricing, and critical flows.
- Prepare for production deployment and observability.
- Refine performance based on real usage.

## Product Principles

- One endpoint for all your AI capacity.
- Free tokens before paid tokens.
- Apps get scoped cards, never raw provider keys.
- Provider failures should not become app failures.
- Every drop of usage should be visible.
- Your keys and data stay yours.
- Seamless by default, configurable when needed.
- Open source, zero telemetry.

## Environment Examples

### FastAPI (`fastapi/.env`)

```env
# database
DATABASE_URL=postgresql+asyncpg://user:password@host:5432/infernet

# clerk
CLERK_SECRET_KEY=sk_test_...
CLERK_JWT_KEY=
CLERK_AUTHORIZED_PARTIES=http://localhost:3000
CLERK_WEBHOOK_SECRET=whsec_...

# secrets
APP_ENCRYPTION_KEY=your-fernet-key
CARD_KEY_SECRET=your-card-key-secret
CORS_ORIGINS=["http://localhost:3000"]
PRICE_SYNC_SECRET=your-price-sync-secret

# provider catalogue keys
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
GOOGLE_API_KEY=
DEEPSEEK_API_KEY=
KIMI_API_KEY=
NVIDIA_API_KEY=
OPENCODE_API_KEY=

# s3-compatible object storage
AWS_ENDPOINT_URL_S3=https://your-storage-endpoint
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_REGION=
AWS_S3_BUCKET_NAME=infernet-bucket

# redis
REDIS_URL=rediss://default:password@host:6379
REDIS_KEY_PREFIX=infernet:
```

### Next.js (`nextjs/.env`)

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...

NEXT_PUBLIC_APP_HOME_ROUTE=/dashboard
NEXT_PUBLIC_APP_ORIGIN=http://localhost:3000
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

## License

MIT. See [LICENSE](LICENSE).
