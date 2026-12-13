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

- Any other specs or details missed or app structure is wrong?

---

Doubts and questions:
- List all developer and user actions for this needed separately.
- Can the balance of a provider be queried per apikey? so its easier to make usage metrics. this whole balance thing also confusing should it be per provider or per key?
- Budgeting/limit setting has to be in tokens or currency?
- how to track the left balance? is it per provider or per apikey? its in tokens or currency? per provider usage left and shit.
- how to get per model specs? dynamicly lookedup or looked up once and stored as data.
- explore all kinds of usage metrics, limits to show. And controlls by the user.

- Why need to have listed dev's apps:
    recommended model and reasoning
    type of model img/audio/text

- How to handle developer's side properly? i know a "apps that support Infernet" is an good index page to have but what else? users may choose to use the app's recommended provider/model or overwrite.


- How to get all this info? whats the best way? anything missing? :
    provider name
    model name
    prompt text (system + user + other chaining)
    max context limit
    limit left
    token used per run

- Explain me the complete openai compatible endpoint specs.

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