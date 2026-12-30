Big corporations hands out free tokens every month, I let you use them in your favourite apps. Users have credits free or paid sitting in different accounts unused by their favourite apps. so we are developing a service/protocol.
Users add their provider keys in infernet and from there the 3rd party apps inference will be powered.
This has to be best world class design to make this incredibly seamless.
providers to support:
    openai
    chatgpt (oauth option so "signin with chatgpt" attaches the account)
    vercel ai gateway
    opencode
    anthropic/claude
    deepseek
    openrouter
    kimi
    google ai provider
    nvidia

---

App structure for now:
org/workspace -> users (for now only singleplayer).
org -> listed inference pools (providers, gateways, chatgpt account connected via oauth).
org -> access cards (the indivisual tokens) each having their virtual key, limits, provider/model specs, owner name.

---

Not to overthink:
auth clerk + session claims to verify user in server.
server fastapi. use clerk jwt key to verify user.
frontend nextjs.
database neondb.
separate "nextjs" and "fastapi" folders under this monorepo, use venv in "fastapi" with proper requirements file to setup that properly.
follow .agents\skills\fastapi-templates for fastapi guide
dont waste time setting up testing now.
follow AGENTS.md .
