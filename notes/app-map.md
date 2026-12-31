whats left:
main dashboard: overview, usage screen, members, providers, logs, settings. settings->member manage, apps(list your app on infernet), connect mcp, delete workspace.
card screen: info, usage, settings-> disable card, delete card.
user popover: pfp, name, email, settings, logout. settings->delete user.

empty states left.
rethink total pages, rethink all pages designs.
each endpoint response should match nextjs service fucntion.
no object type manual surgery when whole object can be passed between functions and server to frotnend.
dashboard front to end interractiosn, usage things how usage is handled.
usage endpoints and fucntions.
cards by id and per workspace per user endpoints. total endpoints.
implement cache headers on endpoitns needed.
only implement auth gate on needed things.

---



/v1/chat/completions (OpenAI compatible)

/v1/messages (Anthropic compatible, for Claude Code)

/v1/models (unified model list)

model = "infernet/auto" or "infernet/fast" or "infernet/reasoning"

need per card/provider models list using api-key when card creation/card edit screen/models listing endpoint.

For OpenCode and DSH users, Infernet dashboard provides a "copy configuration" button that generates ready-to-paste JSON snippets. Users don't need to understand the meaning of @ai-sdk/openai-compatible or baseURL.
^^^^^^^^^^ add this to our mcp guides too.

When OpenAI quota is exhausted, infernet/auto automatically routes to equivalent models

cards -- connected to -- apps
worksapce->listed apps
i am a dev talking to agent -> opens infernet oauth (can be existing user or new, this is the agent connecting to infernet mcp) -- user signs in from login page -> now agent can list the app to infernet.

/v1/models should match openai compatible endpoint.
{
  "object": "list",
  "data": [
    {
      "id": "gpt-6.3-astra",
      "object": "model",
      "created": 1686935002,
      "owned_by": "openai",
      "shutdown_date": null
    }
  ]
}
right now its not.
but i do need to send over the context limits, request response limit numbers or how else will they know.

users can say "connect to infernet.antk.in" to agents and they should do the oauth thing to 1. connect mcp. 2. connect the app so new access card for it to use.


model is not a single item. its provider/model, owner/model thing so apps using this (premade apps or apps built with infernet). need one normalixed solution for both

TRY TO MATCH EXISTING APPS PROTOCOLS FIRST FOR MAXIMUM ADAPTATION THEN NEW INFERNET COMPATIBLE APPS.

apps made with infernet support can have "connect with infernet" oauth or paste in access card key to connect, any other seamless way??? then what about model/provider selection? do i expose a custom /v1/model list for each app? do i let the user through app pick their model/provider? or enforce it through infernet dsahboard?

what about existing apps like claude code or deepseek harness or opencode that support byok, i can paste in the chat/completion api-key then what about provider/model listing and using? 

need to design this app for maximum adaptation by user

apps made with infernet support can have "connect with infernet" oauth or paste in access card key to connect, any other seamless way??? then what about model/provider selection? do i expose a custom /v1/model list for each app? do i let the user through app pick their model/provider? or enforce it through infernet dsahboard?

what about existing apps like claude code or deepseek harness or opencode that support byok, i can paste in the chat/completion api-key then what about provider/model listing and using? 

need to design this app for maximum adaptation by user

but theres not just models no standalone model anywhere its provider/model combo for all model items.
does the harnesses hit /v1/models with specific api-key or let server know about the user? or else how will it know what provider/models are allowed??
does /v1/models need to be a specific response schema or agent can understand my custom shape??
does all agents handle this model-owner/model-id thing and not just a single model item?

we do need to hit infernet server models listing endpoint with either infernet userid or cardid or infernet access token something to return the broke ass user's allowed models list and not our whole supported catalog. or is just the whole catalog fine?


---

landingpage texts:
Use the millions of tokens, free and paid wasted every month.
Infernet is a free and open sourced AI token orchestrator.
Your AI tokens are scattered across providers, infernet let's you universally use every last drop.
Zero telemetry.
quick guide section, using steps.
Any model any porovider.

usecase:
when i open mobile ai chat/agent i wanna select from my available providers and what ai.
i wanna see what each app spends on tokens. (per app, per model, per provider usage logs).
1. either let apps decide what they want. 2. enforce provider/model from infernet.
auto connection to infernet (by oauth)
build with infernet: mcp support, giving ai agents guides to integrate.

error/alert showing on dashboard. notifications thing.


---

better commadn panel.
/connect flow like opencode . connect-> list of providers. (same opencode experience, show account for provider, connected date. "add another" or select using arrow keys r->rename, d->delete).

usage screen filters:

top row (all justify-end):
cards dropdown: highlight already in filter. reusable ui, same for provider, cards, status (success, error), users.
dropdown for range selcetor: last hour, today, week, month, custom.
export dropdown: csv json
reload button.

2nd row (justify-start):
added filters name|value|x
name is card/status/user/provider.
value is respective value (nem fields).
x is to remove it from filter.


fallbk /workspace route. show list of available wokrspaces. create button. next slide for create, accept details, set as active and /dashboard.
create workspace button in ribbon also sends to same place with query params, which sets active screen to "create-workspace" automatically.

public models explorer page.

navigations still very slow. done

if we were to add  ORDER BY, LIMIT, OFFSET, etc things. to base repository list function then how many things will be uniformed and removed from above service functions layer which are manually implementing that??

selected entityId passed down in usage screens so card is constant, others can be compared.

usage chart loading disable tooltip with a prop. done

make the prefetches for tabs actually work. done

connectproviders table disable toggle.

OpenRouter for your free credits. Connect every provider account you have once. Point any AI app at one endpoint.


---

if we add list reading/write support with redis.

public pages:
landingpage
about us
contact us
privacypoliy
termsofservice
usecases
blogs
customers
status
docs
guides
listed apps
compare (openrouter, other gateways)


---


assets reference:
stripe
nanocode
makingsoftware
linear
explore ai gen art/graphics/images/scenaries/assets 
opencode